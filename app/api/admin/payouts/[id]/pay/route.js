import mongoose from "mongoose";
import { connectDB } from "../../../../../lib/db";
import { requireAdmin } from "../../../../../lib/adminAuth";
import Order from "../../../../../schema/order";
import { releasePayout } from "../../../../../lib/payout";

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
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  if (overrideIssue && order.issueStatus === "open" && !note) {
    return Response.json(
      { error: "A note is required to pay an order with an open issue" },
      { status: 400 }
    );
  }

  if (note) {
    await Order.updateOne({ _id: id }, { $set: { adminNote: note } });
  }

  const result = await releasePayout(id, { trigger: "admin", overrideIssue });

  if (!result.ok) {
    return Response.json({ error: result.reason || "Payout failed" }, { status: 409 });
  }

  return Response.json({ success: true, transferId: result.transferId, amount: result.amount });
}
