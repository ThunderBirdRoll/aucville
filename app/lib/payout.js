import Stripe from "stripe";
import Order from "../schema/order";
import "../schema/user"; // register model for populate
import { connectDB } from "./db";
import { sendEmail } from "./sendEmail";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const FEE_PERCENT = 7;
export const AUTO_DAYS = 8;
const STALE_LOCK_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Seller payout is the product amount minus the platform fee.
// Shipping is never transferred: it stays on the platform (FedEx is paid from it).
export function calcPayout(order) {
  const amountCents = Math.round((order.amount || 0) * 100);
  const sellerCents = Math.floor((amountCents * (100 - FEE_PERCENT)) / 100);
  return { amountCents, sellerCents, feeCents: amountCents - sellerCents };
}

// Who may click Received. Missing deliveryMethod counts as shipping.
export function receivableFilter() {
  return {
    $or: [
      { deliveryMethod: "pickup", status: "paid" },
      { deliveryMethod: { $ne: "pickup" }, status: { $in: ["pickup_scheduled", "shipped"] } },
    ],
  };
}

// Orders the cron may pay after 8 days without a buyer response.
export function autoEligibility(now = Date.now()) {
  const cutoff = new Date(now - AUTO_DAYS * DAY_MS);
  return {
    $or: [
      { buyerReceivedAt: { $ne: null } }, // retry of a confirmed order
      // local pickup: 8 days after the payment (paidAt null -> skipped)
      {
        deliveryMethod: "pickup",
        status: "paid",
        paidAt: { $ne: null, $lte: cutoff },
      },
      // shipping: 8 days after the pickup was scheduled
      {
        deliveryMethod: { $ne: "pickup" },
        status: { $in: ["pickup_scheduled", "shipped"] },
        pickupScheduledAt: { $ne: null, $lte: cutoff },
      },
    ],
  };
}

async function sendPayoutEmail({ order, seller, transfer }) {
  try {
    await sendEmail({
      to: process.env.EMAIL_USER,
      subject: `💰 Seller Payout Completed - Order #${order._id}`,
      html: `
      <h2>Seller Payout Successful ✅</h2>
      <p><strong>Order ID:</strong> ${order._id}</p>
      <p><strong>Seller:</strong> ${seller?.username || order.senderId}</p>
      <p><strong>Seller Email:</strong> ${seller?.email || "unknown"}</p>
      <hr>
      <p><strong>Product Amount:</strong> $${Number(order.amount || 0).toFixed(2)}</p>
      <p><strong>Platform Fee:</strong> ${FEE_PERCENT}%</p>
      <p><strong>Seller Received:</strong> $${(transfer.amount / 100).toFixed(2)}</p>
      <hr>
      <p><strong>Stripe Transfer ID:</strong> ${transfer.id}</p>
      <p><strong>Paid At:</strong> ${new Date().toLocaleString()}</p>
    `,
    });
  } catch (emailErr) {
    // an email failure must never fail the payout
    console.error("Failed to send payout email:", emailErr.message);
  }
}

/**
 * The ONLY place a seller payout is created (buyer, cron or admin).
 * Returns { ok, transferId?, amount?, reason? }.
 */
export async function releasePayout(orderId, { trigger, overrideIssue = false }) {
  await connectDB();

  const conditions = [{
    $or: [
      { payoutStatus: { $in: [null, "failed"] } },
      { payoutStatus: "processing", payoutLockedAt: { $lt: new Date(Date.now() - STALE_LOCK_MS) } },
    ],
  }];
  if (trigger === "auto") conditions.push(autoEligibility());
  if (trigger === "buyer") conditions.push({ buyerReceivedAt: { $ne: null } });

  const override = trigger === "admin" && overrideIssue;

  // Atomic claim: only one request can win.
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      stripeTransferId: null,
      status: { $nin: ["pending_payment", "cancelled"] },
      ...(override ? {} : { issueStatus: { $ne: "open" } }),
      $and: conditions,
    },
    { $set: { payoutStatus: "processing", payoutLockedAt: new Date(), payoutTrigger: trigger } },
    { returnDocument: "after" }
  ).populate("senderId");

  if (!order) return { ok: false, reason: "not_eligible_or_in_progress" };

  const id = order._id.toString();
  try {
    const { sellerCents } = calcPayout(order);

    // Reconcile first: a transfer may exist even if our DB write failed.
    const existing = await stripe.transfers.list({ transfer_group: id, limit: 10 });
    let transfer = existing.data.find((t) => t.metadata?.orderId === id);

    if (!transfer) {
      const seller = order.senderId;
      if (!seller?.stripeAccountId || !seller.stripeOnboardingDone) {
        throw new Error("Seller not ready for payouts");
      }
      if (sellerCents <= 0) throw new Error("Invalid payout amount");
      if (!order.paymentIntentId) throw new Error("No buyer payment on order");

      const pi = await stripe.paymentIntents.retrieve(order.paymentIntentId, {
        expand: ["latest_charge"],
      });
      const charge = pi.latest_charge;
      if (pi.status !== "succeeded" || !charge || charge.amount_refunded > 0 || charge.disputed) {
        // Say exactly WHY the payment is not clean so the admin can act on it.
        const why =
          pi.status !== "succeeded" ? `payment status is ${pi.status}`
          : !charge ? "no charge found on the payment"
          : charge.amount_refunded > 0 ? "payment was refunded"
          : "payment is disputed";
        throw new Error(`Buyer payment is not clean (${why})`);
      }

      transfer = await stripe.transfers.create(
        {
          amount: sellerCents,
          currency: "usd",
          destination: seller.stripeAccountId,
          transfer_group: id,
          metadata: { orderId: id, sellerId: seller._id.toString() },
        },
        { idempotencyKey: `payout_${id}_${order.payoutAttempt || 0}` }
      );
    }

    await Order.updateOne(
      { _id: order._id },
      {
        $set: {
          payoutStatus: "paid",
          payoutError: null,
          stripeTransferId: transfer.id,
          sellerPaidAt: new Date(),
          sellerPayoutAmount: transfer.amount / 100,
          ...(trigger !== "admin" && { status: "delivered" }),
          ...(override && order.issueStatus === "open" && { issueStatus: "resolved" }),
        },
      }
    );

    await sendPayoutEmail({ order, seller: order.senderId, transfer });

    return { ok: true, transferId: transfer.id, amount: transfer.amount / 100 };
  } catch (err) {
    await Order.updateOne(
      { _id: order._id },
      {
        $set: { payoutStatus: "failed", payoutError: err.message },
        // New key only when Stripe definitely rejected the request.
        // Keep the same key on timeouts / network / 5xx errors.
        ...(err.type === "StripeInvalidRequestError" && { $inc: { payoutAttempt: 1 } }),
      }
    );
    return { ok: false, reason: err.message };
  }
}
