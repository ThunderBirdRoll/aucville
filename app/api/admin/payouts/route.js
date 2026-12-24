import { connectDB } from "../../../lib/db";
import { requireAdmin } from "../../../lib/adminAuth";
import Order from "../../../schema/order";
import User from "../../../schema/user";
import Auction from "../../../schema/auction";
import { calcPayout } from "../../../lib/payout";

const STALE_LOCK_MS = 10 * 60 * 1000;
const PAGE_SIZE = 10;

function tabFilter(tab) {
  const filters = {
    // open buyer issues, oldest first
    issues: { issueStatus: "open" },
    // waiting on the buyer (no response yet, nothing paid)
    awaiting: {
      buyerReceivedAt: null,
      stripeTransferId: null,
      issueStatus: { $ne: "open" },
      status: { $in: ["paid", "labelled", "pickup_scheduled", "shipped"] },
    },
    // paid but not shipped yet (paid / labelled) — admin decides
    unconfirmed: { status: { $in: ["paid", "labelled"] } },
    // failed payouts, including stale "processing" locks
    failed: {
      $or: [
        { payoutStatus: "failed" },
        { payoutStatus: "processing", payoutLockedAt: { $lt: new Date(Date.now() - STALE_LOCK_MS) } },
      ],
    },
    paid: { $or: [{ payoutStatus: "paid" }, { stripeTransferId: { $ne: null } }] },
  };
  return filters[tab] || filters.issues;
}

export async function GET(req) {
  const session = await requireAdmin();
  if (!session) return Response.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();

  const url = new URL(req.url);
  const tab = url.searchParams.get("tab") || "issues";
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);

  const filter = tabFilter(tab);
  const [total, docs] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter)
      .select("-labelBase64")
      .sort(tab === "issues" ? { issueReportedAt: 1 } : { createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate({ path: "auctionId", select: "title imageUrl", model: Auction })
      .populate({ path: "senderId", select: "username email contact address", model: User })
      .populate({ path: "receiverId", select: "username email contact address", model: User })
      .lean(),
  ]);

  return Response.json({
    tab,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
    orders: docs.map((o) => ({ ...o, payout: calcPayout(o) })),
  });
}
