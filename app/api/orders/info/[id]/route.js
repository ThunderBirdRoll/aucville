import { authOptions } from "../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../lib/db";
import Order from "../../../../schema/order";
import User from "../../../../schema/user";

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

    console.log("Fetched order:", order);

    // seller contact — used for local pickup (address + phone)
    let seller = null;
    if (order.senderId) {
        const s = await User.findById(order.senderId)
            .select("name username contact email")
            .lean();
        if (s) {
            seller = {
                name: s.name || s.username || "Seller",
                contact: s.contact || null,
            };
        }
    }

    return Response.json({ order, seller });
}