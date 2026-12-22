import mongoose from "mongoose";
import Stripe from "stripe";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";
import Order from "../../../schema/order";
import { connectDB } from "../../../lib/db";
import { fulfillOrder } from "../../../lib/fulfillOrder";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// FedEx + emails run inside this request; give it room on Vercel.
export const maxDuration = 60;

const json = (body, status = 200) => Response.json(body, { status });

export async function POST(req) {
  try {
    // 1) Authentication — only a logged-in user may trigger this.
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return json({ error: "Unauthorized" }, 401);

    // 2) Input validation (shape only — never trust the client's values).
    const body = await req.json().catch(() => null);
    const { paymentIntentId, orderId } = body || {};
    if (
      typeof paymentIntentId !== "string" ||
      !paymentIntentId.startsWith("pi_") ||
      typeof orderId !== "string" ||
      !mongoose.isValidObjectId(orderId)
    ) {
      return json({ error: "Valid paymentIntentId and orderId are required" }, 400);
    }

    await connectDB();

    // 3) Authorization — the caller must be the buyer of THIS order.
    const order = await Order.findById(orderId).select("receiverId");
    if (!order) return json({ error: "Order not found" }, 404);
    if (String(order.receiverId) !== String(userId)) {
      return json({ error: "Forbidden" }, 403);
    }

    // 4) Ask Stripe — the client's word is never enough.
    let payment;
    try {
      payment = await stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (err) {
      console.error("[payment/success] Stripe retrieve failed:", err.message);
      return json({ error: "Invalid payment" }, 400);
    }
    if (payment.status !== "succeeded") {
      return json({ error: "Payment not completed" }, 400);
    }

    // 5) Binding + amount + currency checks, atomic claim, shipping, emails.
    const result = await fulfillOrder({ orderId, payment });

    if (!result.ok) {
      const status =
        result.code === "ORDER_NOT_FOUND" ? 404 :
        result.code === "PAYMENT_MISMATCH" ? 400 : 500;
      return json({ error: result.error }, status);
    }

    if (result.alreadyProcessed) {
      return json({ success: true, alreadyProcessed: true, message: "Order already processed" });
    }

    return json({
      success: true,
      message:
        result.deliveryMethod === "pickup"
          ? "Payment verified, pickup order confirmed"
          : "Payment verified, order is being shipped",
      deliveryMethod: result.deliveryMethod,
      shipment: result.shipment,
      // Booleans only — internal error text stays in the logs / DB.
      shipFailed: result.shipFailed,
      pickupFailed: result.pickupFailed,
    });
  } catch (error) {
    console.error("[payment/success]", error);
    return json({ error: "Internal server error" }, 500);
  }
}
