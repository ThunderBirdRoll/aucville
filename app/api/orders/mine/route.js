import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";
import Order from "../../../schema/order";

// Contact details are only shared once the buyer's payment is confirmed.
const PAID_STATUSES = ["paid", "labelled", "pickup_scheduled", "shipped", "delivered"];

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();

  const user = await User.findOne({ email: session.user.email }).lean();
  if (!user) return Response.json({ error: "User not found" }, { status: 404 });

  const sentOrdersRaw = await Order.find({ senderId: user._id })
    .populate("auctionId", "title imageUrl")
    .populate("receiverId", "username contact email address")
    .sort({ createdAt: -1 })
    .lean();

  const receivedOrdersRaw = await Order.find({ receiverId: user._id })
    .populate("auctionId", "title imageUrl")
    .populate("senderId", "username contact email address")
    .sort({ createdAt: -1 })
    .lean();

  // strip the base64 label (it can be huge) but keep its presence flag.
  // Share the other party's contact details only for paid orders.
  const stripLabel = (o, otherUser) => {
    const { labelBase64, ...rest } = o;
    return {
      ...rest,
      senderId: o.senderId?._id || o.senderId,
      receiverId: o.receiverId?._id || o.receiverId,
      counterpart: PAID_STATUSES.includes(o.status) && otherUser
        ? {
            name: otherUser.username || "",
            contact: otherUser.contact || null,
            email: otherUser.email || null,
            address: otherUser.address || null,
          }
        : null,
      hasLabel: !!labelBase64,
    };
  };

  const sentOrders = sentOrdersRaw.map((o) => stripLabel(o, o.receiverId));
  const receivedOrders = receivedOrdersRaw.map((o) => stripLabel(o, o.senderId));

  return Response.json({ sentOrders, receivedOrders });
}
