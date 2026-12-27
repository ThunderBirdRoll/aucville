import mongoose from "mongoose";
import { connectDB } from "../../../../../lib/db";
import { requireAdmin } from "../../../../../lib/adminAuth";
import Order from "../../../../../schema/order";
import { releasePayout } from "../../../../../lib/payout";

const STALE_LOCK_MS = 10 * 60 * 1000;

// Map a releasePayout failure message to a machine-readable code.
function codeFor(reason = "") {
  if (reason.includes("not clean")) return "payment_not_clean";
  if (reason.includes("Seller not ready")) return "seller_not_ready";
  if (reason.includes("No buyer payment")) return "no_payment";
  if (reason.includes("Invalid payout amount")) return "invalid_amount";
  return "failed";
}

export async function POST(req, { params }) {
  const session = await requireAdmin();
  if (!session) return Response.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json({ error: "Invalid order id" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const overrideIssue = body?.overrideIssue === true;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : "";

  await connectDB();

  const order = await Order.findById(id).select("issueStatus").lean();
  if (!order) return Response.json({ error: "Order not found", code: "not_found" }, { status: 404 });

  if (overrideIssue && order.issueStatus === "open" && !note) {
    return Response.json(
      { error: "A note is required to pay an order with an open issue", code: "note_required" },
      { status: 400 }
    );
  }

  if (note) {
    await Order.updateOne({ _id: id }, { $set: { adminNote: note } });
  }

  const result = await releasePayout(id, { trigger: "admin", overrideIssue });

  if (!result.ok) {
    // The atomic claim failed — work out the real cause so the admin sees a clear reason.
    if (result.reason === "not_eligible_or_in_progress") {
      const o = await Order.findById(id)
        .select("stripeTransferId payoutStatus payoutLockedAt issueStatus status")
        .lean();
      if (!o) return Response.json({ error: "Order not found", code: "not_found" }, { status: 404 });
      if (o.stripeTransferId) {
        return Response.json(
          { error: `Already paid — transfer ${o.stripeTransferId}`, code: "already_paid", transferId: o.stripeTransferId },
          { status: 409 }
        );
      }
      if (o.issueStatus === "open" && !overrideIssue) {
        return Response.json(
          { error: "This order has an open issue — use Pay anyway with a note", code: "issue_open" },
          { status: 409 }
        );
      }
      const lockedAt = o.payoutLockedAt ? new Date(o.payoutLockedAt).getTime() : 0;
      if (o.payoutStatus === "processing" && lockedAt && Date.now() - lockedAt < STALE_LOCK_MS) {
        return Response.json(
          { error: "Another payout for this order is already running — wait a moment and refresh", code: "in_progress" },
          { status: 409 }
        );
      }
      return Response.json(
        { error: `Order status "${o.status}" cannot be paid`, code: "not_eligible" },
        { status: 409 }
      );
    }

    return Response.json(
      { error: result.reason || "Payout failed", code: codeFor(result.reason) },
      { status: 409 }
    );
  }

  return Response.json({ success: true, transferId: result.transferId, amount: result.amount });
}
