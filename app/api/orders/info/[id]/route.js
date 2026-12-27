import { authOptions } from "../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../lib/db";
import Order from "../../../../schema/order";
import Auction from "../../../../schema/auction";

export async function GET(req, { params }) {

    await connectDB();
    const { id } = await params;


    const order = await Order.findById(id).lean();
    if (!order) {
        return Response.json(
            { error: "Order not found" },
            { status: 404 }
        );
    }
    if (order.status !== "pending_payment") {
        return Response.json(
            { error: "Order is no longer editable" },
            { status: 400 }
        );
    }

    // Never expose the seller's address or contact details at checkout.
    // Both sides' contact details are shared on the Orders page once payment is confirmed.
    const { senderAddress, ...safeOrder } = order;

    // pickup-only auction? (additive flag — checkout locks the delivery choice)
    let pickupOnly = false;
    if (order.auctionId) {
        const auction = await Auction.findById(order.auctionId)
            .select("deliveryMethod")
            .lean();
        pickupOnly = auction?.deliveryMethod === "pickup";
    }

    return Response.json({ order: safeOrder, pickupOnly });
}