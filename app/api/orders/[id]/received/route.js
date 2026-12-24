import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { authOptions } from "../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../lib/db";
import Order from "../../../../schema/order";
import { receivableFilter, releasePayout } from "../../../../lib/payout";

// Buyer confirms receipt: this releases the payout immediately.
export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json({ error: "Invalid order id" }, { status: 400 });
  }

  await connectDB();

  // Atomic: only the buyer, only a receivable order, only once.
  const order = await Order.findOneAndUpdate(
    {
      _id: id,
      receiverId: session.user.id,
      ...receivableFilter(),
      buyerReceivedAt: null,
      issueStatus: { $ne: "open" },
      stripeTransferId: null,
      payoutStatus: { $ne: "processing" },
    },
    { $set: { buyerReceivedAt: new Date(), status: "delivered" } },
    { new: true }
  );

  if (!order) {
    return Response.json(
      { error: "This order can't be confirmed right now (already confirmed, paid, or under review)" },
      { status: 409 }
    );
  }

  // The confirmation stands even if the payout fails: admin and cron retry it.
  const payout = await releasePayout(id, { trigger: "buyer" });

  return Response.json({
    success: true,
    message: "Receipt confirmed",
    payout: payout.ok ? "paid" : "pending",
  });
}
