import Stripe from "stripe";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";
import Order from "../../../schema/order";
import Auction from "../../../schema/auction";
import { connectDB } from "../../../lib/db";
import { toCents } from "../../../lib/fulfillOrder";
import { ORDER_DONE_STATUSES } from "../../../lib/orderStatus";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const json = (body, status = 200) => Response.json(body, { status });

// An existing intent in one of these states can still be updated and paid.
const REUSABLE_INTENT_STATUSES = [
  "requires_payment_method",
  "requires_confirmation",
  "requires_action",
];

export async function POST(request) {
  try {
    // 1) Authentication
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return json({ error: "Unauthorized" }, 401);

    // 2) Input validation (shape only)
    const body = await request.json().catch(() => null);
    const { amount, orderId, deliveryMethod } = body || {};
    if (typeof orderId !== "string" || !mongoose.isValidObjectId(orderId)) {
      return json({ error: "Valid orderId is required" }, 400);
    }
    let method = deliveryMethod === "pickup" ? "pickup" : "shipping";

    await connectDB();

    // 3) Authorization + 4) state
    const order = await Order.findById(orderId);
    if (!order) return json({ error: "Order not found" }, 404);
    if (String(order.receiverId) !== String(userId)) {
      return json({ error: "Forbidden" }, 403);
    }
    if (ORDER_DONE_STATUSES.includes(order.status)) {
      return json({ error: "This order is already paid or closed" }, 409);
    }

    // Pickup-only auctions: the buyer cannot choose shipping — force pickup
    // (shipping charge 0, no FedEx rate call).
    if (method === "shipping" && order.auctionId) {
      const auction = await Auction.findById(order.auctionId)
        .select("deliveryMethod")
        .lean();
      if (auction?.deliveryMethod === "pickup") method = "pickup";
    }

    // 5) Live shipping rate from our own FedEx route (server-side only).
    //    Pickup = no carrier = 0.
    let shippingCents = 0;
    if (method === "shipping") {
      let rateRes;
      try {
        rateRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/fedex/rate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-key": process.env.INTERNAL_API_KEY || "",
          },
          body: JSON.stringify({ orderId }),
          signal: AbortSignal.timeout(15_000),
        });
      } catch (err) {
        console.error("[create-payment-intent] rate request failed:", err.message);
        return json({ error: "Could not calculate shipping cost for this order" }, 502);
      }
      const rateData = await rateRes.json().catch(() => ({}));
      if (!rateRes.ok || !rateData.success || typeof rateData.price !== "number") {
        return json({ error: "Could not calculate shipping cost for this order" }, 502);
      }
      shippingCents = toCents(rateData.price);
    }

    // 6) Money in integer cents. The client amount is only COMPARED, never used.
    const itemCents = toCents(order.amount);
    const totalCents = itemCents + shippingCents;

    if (typeof amount === "number" && toCents(amount) !== totalCents) {
      return json({ error: "Amount mismatch" }, 400);
    }

    const metadata = {
      orderId: order._id.toString(),
      sellerId: order.senderId.toString(),
      buyerId: order.receiverId.toString(),
      itemAmount: (itemCents / 100).toFixed(2),
      shippingAmount: (shippingCents / 100).toFixed(2),
      deliveryMethod: method,
    };

    // 7) One order = one PaymentIntent.
    let paymentIntent = null;

    if (order.paymentIntentId) {
      try {
        const existing = await stripe.paymentIntents.retrieve(order.paymentIntentId);

        if (["processing", "succeeded", "requires_capture"].includes(existing.status)) {
          return json(
            { error: "A payment for this order is already in progress or completed" },
            409
          );
        }

        if (REUSABLE_INTENT_STATUSES.includes(existing.status)) {
          if (existing.amount === totalCents && existing.metadata?.deliveryMethod === method) {
            paymentIntent = existing;
          } else {
            // Amount/metadata can only change while the intent isn't confirmed.
            try {
              paymentIntent = await stripe.paymentIntents.update(existing.id, {
                amount: totalCents,
                metadata,
              });
            } catch (err) {
              console.error(
                "[create-payment-intent] could not update intent:",
                err.code || err.message
              );
              paymentIntent = null; // treat as unusable -> create a new one
            }
          }
        }
        // canceled / anything else -> create a new intent below
      } catch (err) {
        console.error("[create-payment-intent] could not retrieve intent:", err.code || err.message);
      }
    }

    if (!paymentIntent) {
      paymentIntent = await stripe.paymentIntents.create(
        {
          amount: totalCents,
          currency: "usd",
          automatic_payment_methods: { enabled: true },
          metadata,
        },
        // Parallel calls for the same order/amount/method return the same intent.
        { idempotencyKey: `order_${orderId}_${totalCents}_${method}` }
      );
    }

    const shippingAmount = shippingCents / 100;
    const totalAmount = totalCents / 100;

    // 9) Conditional save: only if the order is still unpaid.
    const saved = await Order.findOneAndUpdate(
      { _id: order._id, status: { $nin: ORDER_DONE_STATUSES } },
      {
        $set: {
          paymentIntentId: paymentIntent.id,
          shippingAmount,
          totalAmount,
          deliveryMethod: method,
        },
      },
      { new: true }
    );
    if (!saved) return json({ error: "This order is already paid or closed" }, 409);

    return json({
      clientSecret: paymentIntent.client_secret,
      itemAmount: itemCents / 100,
      shippingAmount,
      totalAmount,
    });
  } catch (error) {
    // 10) Details server-side only, generic message to the client.
    console.error("[create-payment-intent]", error.type || error.message);
    return json({ error: "Could not start payment. Please try again." }, 500);
  }
}
