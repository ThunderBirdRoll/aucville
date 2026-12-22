import { getServerSession } from "next-auth";
import { authOptions } from "../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../lib/db";
import User from "../../../../schema/user";
import Order from "../../../../schema/order";
import mongoose from "mongoose";
import { sendEmail } from "../../../../lib/sendEmail";

// FedEx runs inside the retry request.
export const maxDuration = 60;

export async function GET(req, { params }) {

   let id = await params;
  const session = await getServerSession(authOptions);
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();

  const user = await User.findOne({ email: session.user.email }).lean();
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });
  id = new mongoose.Types.ObjectId(id);
  const order = await Order.findById(id).lean();
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  // Only the seller (sender) can download their own label
  if (String(order.senderId) !== String(user._id)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!order.labelBase64) {
    return Response.json({ error: "Label not generated yet" }, { status: 404 });
  }

  const pdfBuffer = Buffer.from(order.labelBase64, "base64");

  return new Response(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="shipping-label-${order._id}.pdf"`,
    },
  });
}

// Retry label generation for a paid shipping order (seller only).
// The client can no longer call /api/fedex/ship directly (internal key).
export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();

  const user = await User.findOne({ email: session.user.email }).lean();
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json({ error: "Invalid order id" }, { status: 400 });
  }

  const order = await Order.findById(id);
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  if (String(order.senderId) !== String(user._id)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (order.deliveryMethod === "pickup") {
    return Response.json({ error: "Local pickup order — no shipping label needed" }, { status: 400 });
  }
  if (order.status !== "paid") {
    return Response.json({ error: `Order is "${order.status}" — label retry is only for paid orders` }, { status: 400 });
  }
  if (order.labelBase64 || order.trackingNumber) {
    return Response.json({ error: "Label already generated" }, { status: 400 });
  }

  const shipRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/fedex/ship`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-key": process.env.INTERNAL_API_KEY || "",
    },
    body: JSON.stringify({ orderId: String(order._id) }),
    signal: AbortSignal.timeout(25_000),
  });
  const data = await shipRes.json().catch(() => ({}));

  if (!shipRes.ok || !data.success) {
    return Response.json(
      { success: false, error: data.error || "FedEx ship failed", details: data.details || null },
      { status: shipRes.status === 401 ? 502 : shipRes.status }
    );
  }

  // Schedule the FedEx pickup too: fulfillOrder won't run again for this
  // order (it is already claimed), so nobody else would do it.
  let pickupError = null;
  try {
    const pickRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/fedex/pickup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-key": process.env.INTERNAL_API_KEY || "",
      },
      body: JSON.stringify({ orderId: String(order._id) }),
      signal: AbortSignal.timeout(25_000),
    });
    const pickData = await pickRes.json().catch(() => ({}));
    if (!pickRes.ok || !pickData.success) pickupError = pickData.error || "FedEx pickup failed";
  } catch (err) {
    pickupError = err.message || "FedEx pickup failed";
  }
  if (pickupError) console.error("[label] pickup failed:", pickupError);

  // Email the label to the seller for the same reason.
  let emailSent = false;
  if (data.labelBase64) {
    try {
      await sendEmail({
        to: user.email,
        subject: "Your FedEx shipping label is ready 📦",
        html: `
          <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f4f4f7;">
            <div style="background:#fff;border-radius:8px;padding:24px;border:1px solid #e5e7eb;">
              <h1 style="color:#4d148c;font-size:20px;margin:0 0 16px;">Aucville</h1>
              <p style="color:#374151;font-size:15px;">Hi ${String(user.username || "there").replace(/[&<>"']/g, "")},</p>
              <p style="color:#374151;font-size:15px;">Your FedEx shipping label is attached as a PDF. Tracking number:
                <strong>${String(data.trackingNumber)}</strong></p>
              <p style="color:#6b7280;font-size:13px;">Order ID: ${String(order._id)}</p>
              <p style="color:#374151;font-size:15px;">Print it, attach it to the package, and hand it to the courier.</p>
            </div>
          </div>`,
        attachments: [
          {
            filename: `shipping-label-${data.trackingNumber}.pdf`,
            content: Buffer.from(data.labelBase64, "base64"),
            contentType: "application/pdf",
          },
        ],
      });
      emailSent = true;
    } catch (err) {
      console.error("[label] email failed:", err.message);
    }
  }

  return Response.json({
    success: true,
    trackingNumber: data.trackingNumber,
    serviceType: data.serviceType,
    pickupScheduled: !pickupError,
    emailSent,
  });
}