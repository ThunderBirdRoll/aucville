// app/api/webhooks/stripe/route.js
import Stripe from "stripe";
import { connectDB } from "../../../lib/db"
import User from "../../../schema/user";
import { fulfillOrder } from "../../../lib/fulfillOrder";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Fulfilment (FedEx + emails) runs inside this request.
export const maxDuration = 60;

export async function POST(req) {
  const body = await req.text(); // must be raw text, not parsed JSON
  const sig = req.headers.get("stripe-signature");

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  await connectDB();

  if (event.type === "account.updated") {
    const account = event.data.object;
    await User.findOneAndUpdate(
      { stripeAccountId: account.id },
      { stripeOnboardingDone: account.details_submitted && account.payouts_enabled }
    );
  }

  if (event.type === "payment_intent.succeeded") {
    const payment = event.data.object;
    const orderId = payment.metadata?.orderId;

    if (orderId) {
      // Same shared logic as the client route; the atomic claim inside
      // fulfillOrder makes sure the order is fulfilled only once.
      const result = await fulfillOrder({ orderId, payment });
      if (!result.ok) {
        console.error("[webhook] fulfilment failed:", result.code, result.error);
      }
    }
  }

  return Response.json({ received: true });
}
