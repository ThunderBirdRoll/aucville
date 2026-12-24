import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../lib/db";
import Order from "../../../../schema/order";
import User from "../../../../schema/user";
import Auction from "../../../../schema/auction";
import { sendEmail } from "../../../../lib/sendEmail";

const REASONS = ["not_received", "damaged", "wrong_item", "other"];

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

// Buyer reports an issue: this blocks the payout until an admin acts.
export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json({ error: "Invalid order id" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const reason = body?.reason;
  if (!REASONS.includes(reason)) {
    return Response.json({ error: "A valid reason is required" }, { status: 400 });
  }
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : null;

  await connectDB();

  const order = await Order.findOneAndUpdate(
    {
      _id: id,
      receiverId: session.user.id,
      status: { $in: ["paid", "labelled", "pickup_scheduled", "shipped"] },
      buyerReceivedAt: null,
      issueStatus: null,
      stripeTransferId: null,
      payoutStatus: { $ne: "processing" },
    },
    {
      $set: {
        issueStatus: "open",
        issueReason: reason,
        issueNote: note || null,
        issueReportedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!order) {
    return Response.json({ error: "This order can't be reported right now" }, { status: 409 });
  }

  // Tell the admin team (email failure must not undo the report).
  try {
    const [buyer, seller, auction] = await Promise.all([
      User.findById(order.receiverId).lean(),
      User.findById(order.senderId).lean(),
      Auction.findById(order.auctionId).lean(),
    ]);

    await sendEmail({
      to: process.env.ADMIN_EMAIL,
      subject: `⚠️ Issue reported on order ${order._id}`,
      html: `
        <h2 style="font-family:Arial,sans-serif;color:#111827;">New issue reported</h2>
        <table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse;">
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Order</td><td>${esc(order._id)}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Item</td><td>${esc(auction?.title || "Unknown item")}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Reason</td><td>${esc(reason)}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Note</td><td>${esc(note || "—")}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Buyer</td><td>${esc(buyer?.username)} · ${esc(buyer?.email)} · ${esc(buyer?.contact || "no phone")}</td></tr>
          <tr><td style="padding:4px 12px 4px 0;color:#6b7280;">Seller</td><td>${esc(seller?.username)} · ${esc(seller?.email)} · ${esc(seller?.contact || "no phone")}</td></tr>
        </table>
        <p style="font-family:Arial,sans-serif;font-size:14px;color:#92400e;">
          Payout is blocked until you resolve this in the admin panel.
        </p>`,
    });
  } catch (err) {
    console.error("[report-issue] admin email failed:", err.message);
  }

  return Response.json({ success: true, message: "Issue reported — under review" });
}
