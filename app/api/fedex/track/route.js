// app/api/fedex/track/route.js
import { NextResponse } from "next/server";
import { connectDB } from "../../../lib/db";
import Order from "../../../schema/order";
import { autoEligibility, calcPayout, releasePayout } from "../../../lib/payout";
import { sendMissedBuyerNotices } from "../../../lib/buyerNotice";

// Daily cron: auto payout after 8 days + catching up on missed buyer notices.
// Call with ?dryRun=1 to list what would be paid WITHOUT paying or emailing.
export async function GET(request) {
    const secret = process.env.CRON_SECRET;
    const auth = request.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";

        await connectDB();

        const eligible = await Order.find({
            ...autoEligibility(),
            stripeTransferId: null,
            issueStatus: { $ne: "open" },
        })
            .select("_id amount deliveryMethod status paidAt pickupScheduledAt")
            .lean();

        if (dryRun) {
            return NextResponse.json({
                success: true,
                dryRun: true,
                count: eligible.length,
                orders: eligible.map((o) => ({
                    orderId: o._id.toString(),
                    deliveryMethod: o.deliveryMethod || "shipping",
                    status: o.status,
                    amount: o.amount,
                    ...calcPayout(o),
                })),
            });
        }

        // Catch up on buyer notices first (the hooks handle the normal path).
        const notices = await sendMissedBuyerNotices();

        const results = [];
        for (const o of eligible) {
            results.push({
                orderId: o._id.toString(),
                ...(await releasePayout(o._id.toString(), { trigger: "auto" })),
            });
        }

        return NextResponse.json({ success: true, results, notices });
    } catch (err) {
        console.error("payout cron failed:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}


//    fedex track later implement
// export async function POST(req) {
//     try {
//         const { orderId } = await req.json();
//         console.log("[track] ── START ──────────────────────────────");
//         console.log("[track] orderId:", orderId);

//         if (!orderId) {
//             return NextResponse.json(
//                 { success: false, error: "orderId is required" },
//                 { status: 400 }
//             );
//         }

//         await connectDB();

//         // GET ORDER
//         const order = await Order.findById(orderId);
//         console.log("[track] order:", order ? JSON.stringify({
//             _id: order._id,
//             status: order.status,
//             trackingNumber: order.trackingNumber,
//         }, null, 2) : "NOT FOUND");

//         if (!order) {
//             return NextResponse.json(
//                 { success: false, error: "Order not found" },
//                 { status: 404 }
//             );
//         }

//         if (!order.trackingNumber) {
//             console.log("[track] ❌ no trackingNumber on order");
//             return NextResponse.json(
//                 { success: false, error: "No tracking number assigned to this order yet" },
//                 { status: 422 }
//             );
//         }

//         // GET FEDEX TOKEN
//         console.log("[track] fetching FedEx token...");
//         console.log("[track] FEDEX_BASE_URL:", process.env.FEDEX_BASE_URL);
//         console.log("[track] FEDEX_CLIENT_ID:", process.env.FEDEX_CLIENT_ID?.slice(0, 6) + "...");
//         const token = await getFedexToken();
//         console.log("[track] token:", token ? token.slice(0, 20) + "..." : "❌ NULL");

//         if (!token) {
//             console.error("[track] ❌ no FedEx token — check FEDEX_CLIENT_ID / FEDEX_CLIENT_SECRET / FEDEX_BASE_URL");
//             return NextResponse.json(
//                 { success: false, error: "Failed to authenticate with FedEx" },
//                 { status: 500 }
//             );
//         }

//         // BUILD PAYLOAD — Track by Tracking Number (NOT MPS)
//         const payload = {
//             includeDetailedScans: true,
//             trackingInfo: [
//                 {
//                     trackingNumberInfo: {
//                         trackingNumber: order.trackingNumber,
//                     },
//                 },
//             ],
//         };
//         console.log("[track] request payload:", JSON.stringify(payload, null, 2));
//         console.log("[track] hitting URL:", `${process.env.FEDEX_BASE_URL}/track/v1/trackingnumbers`);

//         // CALL FEDEX TRACK API
//         const response = await fetch(
//             `${process.env.FEDEX_BASE_URL}/track/v1/trackingnumbers`,
//             {
//                 method: "POST",
//                 headers: {
//                     "Content-Type": "application/json",
//                     Authorization: `Bearer ${token}`,
//                     "X-locale": "en_US",
//                 },
//                 body: JSON.stringify(payload),
//             }
//         );

//         console.log("[track] FedEx HTTP status:", response.status, response.statusText);

//         const data = await response.json();
//         console.log("[track] FedEx full response:", JSON.stringify(data, null, 2));

//         if (!response.ok) {
//             console.error("[track] ❌ FedEx track failed");
//             return NextResponse.json(
//                 { success: false, error: "FedEx track failed", details: data },
//                 { status: response.status }
//             );
//         }

//         const result = data?.output?.completeTrackResults?.[0]?.trackResults?.[0];
//         console.log("[track] result extracted:", result ? "✅" : "❌ empty");
//         console.log("[track] latestStatusDetail:", JSON.stringify(result?.latestStatusDetail, null, 2));
//         console.log("[track] scanEvents count:", result?.scanEvents?.length ?? 0);
//         console.log("[track] dateAndTimes:", JSON.stringify(result?.dateAndTimes, null, 2));

//         if (!result) {
//             return NextResponse.json(
//                 { success: false, error: "No tracking data returned from FedEx" },
//                 { status: 502 }
//             );
//         }

//         // ── FedEx uses "scanEvents" per their API docs ──
//         const scanEvents = result.scanEvents ?? [];
//         const latestEvent = scanEvents[0];

//         // UPDATE ORDER STATUS
//         const fedexStatusCode = result.latestStatusDetail?.code;
//         console.log("[track] fedexStatusCode:", fedexStatusCode);

//         // Extend this map as needed — FedEx has many more codes
//         // (RS = returned to shipper, CA = cancelled, SE = shipment exception, DE = delivery exception, etc.)
//         const statusMap = {
//             DL: "delivered",
//             IT: "shipped",
//             PU: "pickup_scheduled",
//             OC: "labelled",
//         };

//         const newStatus = statusMap[fedexStatusCode];
//         console.log("[track] newStatus:", newStatus ?? "no mapping — keeping: " + order.status);

//         if (newStatus && order.status !== newStatus) {
//             await Order.findByIdAndUpdate(orderId, { status: newStatus });
//             console.log(`[track] ✅ order status updated: ${order.status} → ${newStatus}`);
//         }

//         // ESTIMATED DELIVERY
//         const estimatedDeliveryEntry = result.dateAndTimes?.find(
//             (d) => d.type === "ESTIMATED_DELIVERY"
//         );
//         const estimatedDelivery =
//             estimatedDeliveryEntry?.dateTime ??
//             result.estimatedDeliveryTimeWindow?.window?.ends ??
//             result.standardTransitTimeWindow?.window?.ends ??
//             null;
//         console.log("[track] estimatedDelivery:", estimatedDelivery);

//         // ACTUAL DELIVERY
//         const actualDeliveryEntry = result.dateAndTimes?.find(
//             (d) => d.type === "ACTUAL_DELIVERY"
//         );
//         const actualDelivery = actualDeliveryEntry?.dateTime ?? null;
//         console.log("[track] actualDelivery:", actualDelivery);
//         console.log("[track] ── END ────────────────────────────────");

//         return NextResponse.json({
//             success: true,
//             trackingNumber: order.trackingNumber,
//             orderStatus: newStatus ?? order.status,
//             fedexStatus: result.latestStatusDetail?.statusByLocale ?? null,
//             fedexStatusCode: fedexStatusCode ?? null,
//             fedexStatusDescription: result.latestStatusDetail?.description ?? null,
//             estimatedDelivery,
//             actualDelivery,
//             latestEvent: latestEvent
//                 ? {
//                     description: latestEvent.eventDescription,
//                     derivedStatus: latestEvent.derivedStatus,
//                     timestamp: latestEvent.date,
//                     location: [
//                         latestEvent.scanLocation?.city,
//                         latestEvent.scanLocation?.stateOrProvinceCode,
//                         latestEvent.scanLocation?.countryCode,
//                     ]
//                         .filter(Boolean)
//                         .join(", "),
//                     exceptionDescription: latestEvent.exceptionDescription ?? null,
//                     delayDetail: latestEvent.delayDetail ?? null,
//                 }
//                 : null,
//             events: scanEvents.map((e) => ({
//                 description: e.eventDescription,
//                 derivedStatus: e.derivedStatus,
//                 timestamp: e.date,
//                 location: [
//                     e.scanLocation?.city,
//                     e.scanLocation?.stateOrProvinceCode,
//                     e.scanLocation?.countryCode,
//                 ]
//                     .filter(Boolean)
//                     .join(", "),
//                 exceptionDescription: e.exceptionDescription ?? null,
//                 delayDetail: e.delayDetail ?? null,
//             })),
//         });

//     } catch (error) {
//         console.error("[track] ❌ unhandled error:", error.message);
//         console.error("[track] stack:", error.stack);
//         return NextResponse.json(
//             { success: false, error: error.message },
//             { status: 500 }
//         );
//     }
// }