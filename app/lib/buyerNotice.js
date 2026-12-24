import Order from "../schema/order";
import User from "../schema/user";
import { sendEmail } from "./sendEmail";
import { AUTO_DAYS } from "./payout";

const DAY_MS = 24 * 60 * 60 * 1000;

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

export function fmtDate(date) {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// Which notice (if any) this order currently deserves.
// - pickup paid: warn the buyer with the refund deadline (paidAt + 6 days)
// - shipping pickup_scheduled/shipped: tell the buyer about Received + the
//   auto payout date (pickupScheduledAt + 8 days)
export function buyerNoticeFor(order) {
  if (!order || order.buyerNotifiedAt) return null;
  if (order.deliveryMethod === "pickup" && order.status === "paid" && order.paidAt) {
    return {
      type: "pickup_warning",
      deadline: new Date(new Date(order.paidAt).getTime() + 6 * DAY_MS),
    };
  }
  if (
    order.deliveryMethod !== "pickup" &&
    ["pickup_scheduled", "shipped"].includes(order.status) &&
    order.pickupScheduledAt
  ) {
    return {
      type: "shipping_shipped",
      autoPayoutAt: new Date(new Date(order.pickupScheduledAt).getTime() + AUTO_DAYS * DAY_MS),
    };
  }
  return null;
}

// Mongo filter for orders that still need a notice.
export function missedNoticeFilter() {
  return {
    buyerNotifiedAt: null,
    $or: [
      { deliveryMethod: "pickup", status: "paid", paidAt: { $ne: null } },
      {
        deliveryMethod: { $ne: "pickup" },
        status: { $in: ["pickup_scheduled", "shipped"] },
        pickupScheduledAt: { $ne: null },
      },
    ],
  };
}

/**
 * Send the buyer notice for one order, at most once.
 * Never throws: callers are existing flows that must not be affected.
 */
export async function sendBuyerNotice(orderId) {
  try {
    const order = await Order.findById(orderId);
    const notice = buyerNoticeFor(order);
    if (!notice) return { sent: false, reason: "not_applicable" };

    const buyer = await User.findById(order.receiverId).lean();
    if (!buyer?.email) return { sent: false, reason: "no_buyer_email" };

    const ordersUrl = `${process.env.NEXT_PUBLIC_BASE_URL || ""}/orders`;
    const isPickup = notice.type === "pickup_warning";

    const rows = isPickup
      ? `
        <p style="color:#374151;font-size:15px;line-height:1.6;">
          Your item is ready to collect from the seller. Open your orders page and click
          <strong>Received</strong> only after you have collected it.
        </p>
        <p style="color:#92400e;background:#fff7e6;border-left:4px solid #f59e0b;padding:12px 16px;border-radius:4px;font-size:14px;">
          If we do not receive your confirmation or an issue report by
          <strong>${fmtDate(notice.deadline)}</strong>, we are not responsible for any refund.
        </p>`
      : `
        <p style="color:#374151;font-size:15px;line-height:1.6;">
          Your package has been picked up by FedEx. Once it arrives, open your orders page and click
          <strong>Received</strong> (or report an issue if something is wrong).
        </p>
        <p style="color:#92400e;background:#fff7e6;border-left:4px solid #f59e0b;padding:12px 16px;border-radius:4px;font-size:14px;">
          If we do not hear from you, the seller is paid automatically on
          <strong>${fmtDate(notice.autoPayoutAt)}</strong>.
        </p>`;

    await sendEmail({
      to: buyer.email,
      subject: isPickup ? "Your item is ready for pickup 🤝" : "Your order shipped 📦",
      html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#f4f4f7;padding:24px;">
        <div style="background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
          <div style="background:#4d148c;padding:20px 24px;">
            <h1 style="color:#fff;font-size:20px;margin:0;">Aucville</h1>
          </div>
          <div style="padding:24px;">
            <h2 style="color:#111827;font-size:18px;margin-top:0;">
              ${isPickup ? "Ready for pickup" : "Your order is on its way"} ✅
            </h2>
            <p style="color:#374151;font-size:15px;line-height:1.6;">Hi ${esc(buyer.username || "there")},</p>
            ${rows}
            <p style="margin:24px 0;">
              <a href="${esc(ordersUrl)}" style="background:#1a7a48;color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-size:14px;font-weight:600;">
                Open my orders
              </a>
            </p>
            <p style="color:#6b7280;font-size:12px;">Order ID: ${esc(order._id)}</p>
          </div>
        </div>
      </div>`,
    });

    // Only after the email actually went out.
    await Order.updateOne(
      { _id: order._id, buyerNotifiedAt: null },
      { $set: { buyerNotifiedAt: new Date() } }
    );

    return { sent: true, type: notice.type };
  } catch (err) {
    console.error("[buyerNotice] failed:", err.message);
    return { sent: false, reason: err.message };
  }
}

// Used by the cron to catch up on missed notices.
export async function sendMissedBuyerNotices(limit = 50) {
  const orders = await Order.find(missedNoticeFilter()).select("_id").limit(limit).lean();
  const results = [];
  for (const o of orders) {
    results.push({ orderId: o._id.toString(), ...(await sendBuyerNotice(o._id)) });
  }
  return results;
}
