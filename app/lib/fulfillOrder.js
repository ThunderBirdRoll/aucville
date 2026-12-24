import Order from "../schema/order";
import User from "../schema/user";
import Auction from "../schema/auction";
import { sendEmail } from "./sendEmail";
import { ORDER_DONE_STATUSES } from "./orderStatus";
import { sendBuyerNotice } from "./buyerNotice";

/**
 * Shared fulfilment logic for a paid order.
 * Called from BOTH the client "payment/success" route and the Stripe
 * webhook (payment_intent.succeeded). The atomic claim guarantees the order
 * is fulfilled exactly once, whoever gets there first.
 */

const CURRENCY = "usd"; // create-payment-intent always charges in usd

// ───────────────────────── helpers ─────────────────────────

// Money: DB stores dollars, Stripe wants cents. ONE converter.
export const toCents = (usd) => Math.round(Number(usd) * 100);

const formatUSD = (cents) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

// User-controlled text (auction title, names) must never reach email HTML raw.
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

// Internal call to our own FedEx routes: shared secret + timeout.
// Those routes reject requests without a matching x-internal-key header.
async function callInternal(path, body) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-key": process.env.INTERNAL_API_KEY || "",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || `${path} failed (${res.status})`);
  }
  return data;
}

// One email shell instead of two copy-pasted templates.
function emailShell({ heading, greetingName, intro, rows, notice, outro }) {
  const rowsHtml = rows
    .filter(Boolean)
    .map(([label, value]) => `
        <tr>
          <td style="padding:8px 0;color:#6b7280;width:40%;">${esc(label)}</td>
          <td style="padding:8px 0;color:#111827;font-weight:600;">${esc(value)}</td>
        </tr>`)
    .join("");

  const bg = notice.ok ? "#ecfdf5" : "#fff7e6";
  const border = notice.ok ? "#10b981" : "#f59e0b";
  const color = notice.ok ? "#065f46" : "#92400e";

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#f4f4f7;padding:24px;">
    <div style="background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="background:#4d148c;padding:20px 24px;">
        <h1 style="color:#fff;font-size:20px;margin:0;">Aucville</h1>
      </div>
      <div style="padding:24px;">
        <h2 style="color:#111827;font-size:18px;margin-top:0;">${esc(heading)}</h2>
        <p style="color:#374151;font-size:15px;line-height:1.6;">Hi ${esc(greetingName || "there")},</p>
        <p style="color:#374151;font-size:15px;line-height:1.6;">${esc(intro)}</p>
        <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">${rowsHtml}</table>
        <div style="background:${bg};border-left:4px solid ${border};padding:12px 16px;border-radius:4px;margin:20px 0;">
          <p style="margin:0;color:${color};font-size:14px;">${esc(notice.text)}</p>
        </div>
        <p style="color:#374151;font-size:15px;line-height:1.6;">${esc(outro)}</p>
      </div>
      <div style="background:#f9fafb;padding:16px 24px;text-align:center;">
        <p style="color:#9ca3af;font-size:12px;margin:0;">
          This is an automated message from Aucville. Please don't reply directly to this email.
        </p>
      </div>
    </div>
  </div>`;
}

// ───────────────────────── main ─────────────────────────

/**
 * @param {{ orderId: string, payment: import("stripe").Stripe.PaymentIntent }} args
 */
export async function fulfillOrder({ orderId, payment }) {
  // 1) Load everything BEFORE claiming, so a missing buyer/seller can never
  //    leave the order stuck in "paid" with nothing shipped.
  const order = await Order.findById(orderId);
  if (!order) return { ok: false, code: "ORDER_NOT_FOUND", error: "Order not found" };

  const [buyer, seller, auction] = await Promise.all([
    User.findById(order.receiverId),
    User.findById(order.senderId),
    Auction.findById(order.auctionId),
  ]);
  if (!buyer || !seller) {
    console.error("[fulfillOrder] missing buyer/seller", orderId);
    return { ok: false, code: "MISSING_PARTIES", error: "Order is missing buyer or seller data" };
  }

  // 2) The payment must really belong to this order.
  const expectedCents = toCents(order.totalAmount);
  if (
    payment.status !== "succeeded" ||
    payment.metadata?.orderId !== String(order._id) ||
    payment.amount !== expectedCents ||
    payment.currency !== CURRENCY
  ) {
    // Include the PaymentIntent id so an admin can find and refund it.
    console.error(
      `[fulfillOrder] PAYMENT_MISMATCH payment=${payment.id} order=${orderId} ` +
      `expected=${expectedCents}${CURRENCY} got=${payment.amount}${payment.currency}`
    );
    return { ok: false, code: "PAYMENT_MISMATCH", error: "Payment does not match this order" };
  }

  // 3) ATOMIC claim: only ONE caller can flip the status; everyone else gets
  //    null and stops. No double shipment, no double emails.
  //    "cancelled" is in ORDER_DONE_STATUSES, so a cancelled order is never fulfilled.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: { $nin: ORDER_DONE_STATUSES } },
    { $set: { status: "paid", paymentIntentId: payment.id, paidAt: new Date() } },
    { new: true }
  );
  if (!claimed) return { ok: true, alreadyProcessed: true };

  const isPickup = claimed.deliveryMethod === "pickup";
  const itemTitle = auction?.title || "Auction Item";
  const amountLabel = formatUSD(expectedCents);
  const failures = [];

  // 4) FedEx shipment (not for local pickup).
  let shipment = null;
  if (!isPickup) {
    try {
      // /api/fedex/ship persists status/trackingNumber/label on the order itself.
      shipment = await callInternal("/api/fedex/ship", { orderId: String(order._id) });
    } catch (err) {
      failures.push(`ship: ${err.message}`);
      console.error("[fulfillOrder] FedEx ship failed:", err.message);
    }
  }

  const pickupAddress = (() => {
    const a = seller.address || order.senderAddress || {};
    return (
      [a.addressline1, a.addressline2, [a.city, a.state, a.zip].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ") || "Address shared after coordination"
    );
  })();

  const buyerNotice = shipment
    ? { ok: true, text: "📦 Your order has shipped and is on its way!" }
    : isPickup
      ? {
          ok: false,
          text: `🤝 Local pickup — contact the seller${seller.contact ? ` at ${seller.contact}` : ""} to arrange a time. No shipping fee was charged.`,
        }
      : { ok: false, text: "⏳ The seller has been notified and will prepare your shipment shortly." };

  const sellerNotice = shipment
    ? { ok: true, text: "📎 Your FedEx shipping label is attached as a PDF. Print it and attach it to the package." }
    : isPickup
      ? { ok: false, text: "🤝 The buyer chose local pickup — they'll contact you to arrange the hand-off. No shipping label needed." }
      : { ok: false, text: "⚠️ FedEx could not generate the label (service temporarily unavailable). You can retry from your Orders page; if it keeps failing, please contact support." };

  // 5) Emails are independent: send in parallel, one failure never blocks the other.
  const buyerEmail = {
    to: buyer.email,
    subject: "Your Purchase is Confirmed 🎉",
    html: emailShell({
      heading: "Payment Successful ✅",
      greetingName: buyer.username,
      intro: "Thank you for your purchase! We've successfully received your payment. Here are your order details:",
      rows: [
        ["Item", itemTitle],
        ["Amount Paid", amountLabel],
        ["Order ID", String(order._id)],
        isPickup && ["Pickup address", pickupAddress],
        isPickup && ["Seller phone", seller.contact || "—"],
        shipment && ["Tracking Number", shipment.trackingNumber],
      ],
      notice: buyerNotice,
      outro: "Thank you for shopping with Aucville!",
    }),
  };

  const sellerEmail = {
    to: seller.email,
    subject: shipment ? "Item Sold — Shipping Label Attached 📦" : "Your Item Has Been Sold 🎉",
    html: emailShell({
      heading: "Congratulations 🎉",
      greetingName: seller.username,
      intro: "Good news — your auction listing has been purchased successfully. Here are the order details:",
      rows: [
        ["Item Sold", itemTitle],
        ["Sale Amount", amountLabel],
        ["Order ID", String(order._id)],
        shipment && ["Tracking Number", shipment.trackingNumber],
      ],
      notice: sellerNotice,
      outro: "The buyer has completed payment successfully — thanks for selling with Aucville!",
    }),
    ...(shipment?.labelBase64 && {
      attachments: [
        {
          filename: `shipping-label-${shipment.trackingNumber}.pdf`,
          content: Buffer.from(shipment.labelBase64, "base64"),
          contentType: "application/pdf",
        },
      ],
    }),
  };

  const [buyerRes, sellerRes] = await Promise.allSettled([
    sendEmail(buyerEmail),
    sendEmail(sellerEmail),
  ]);
  if (buyerRes.status === "rejected") {
    failures.push("buyer email");
    console.error("[fulfillOrder] buyer email failed:", buyerRes.reason?.message);
  }
  if (sellerRes.status === "rejected") {
    failures.push("seller email");
    console.error("[fulfillOrder] seller email failed:", sellerRes.reason?.message);
  }

  // Pickup buyer notice (email) — at most once, never affects fulfilment.
  if (isPickup) {
    try {
      await sendBuyerNotice(claimed._id);
    } catch (noticeErr) {
      console.error("[fulfillOrder] buyer notice failed:", noticeErr.message);
    }
  }

  // 6) FedEx pickup (only when a label exists).
  let pickupFailed = false;
  if (shipment) {
    try {
      await callInternal("/api/fedex/pickup", { orderId: String(order._id) });
    } catch (err) {
      pickupFailed = true;
      failures.push(`pickup: ${err.message}`);
      console.error("[fulfillOrder] FedEx pickup failed:", err.message);
    }
  }

  // 7) Persist failures so support / a retry job can act on them.
  if (failures.length) {
    await Order.updateOne({ _id: order._id }, { $set: { fulfillmentError: failures.join(" | ") } });
  }

  return {
    ok: true,
    deliveryMethod: isPickup ? "pickup" : "shipping",
    shipment: shipment
      ? { trackingNumber: shipment.trackingNumber, serviceType: shipment.serviceType }
      : null,
    shipFailed: !isPickup && !shipment,
    pickupFailed,
  };
}
