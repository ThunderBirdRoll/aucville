// app/api/payment/seller/account/dashboard-link/route.js
import Stripe from "stripe";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth/[...nextauth]/route";
import User from "../../../../../schema/user";
import { connectDB } from "../../../../../lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Opens the seller's Stripe Express Dashboard (balance, payouts, bank details).
// The login link is single-use and short-lived: create it on every click, never store it.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();
    const user = await User.findById(session.user.id).select("stripeAccountId");
    if (!user?.stripeAccountId) {
      return Response.json({ error: "No payout account found" }, { status: 404 });
    }

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    if (!account.details_submitted) {
      return Response.json(
        { error: "Finish your payout setup first." },
        { status: 409 }
      );
    }

    const loginLink = await stripe.accounts.createLoginLink(user.stripeAccountId);
    return Response.json({ url: loginLink.url });
  } catch (err) {
    console.error("Error creating dashboard link:", err.type, err.code, err.message);
    return Response.json({ error: "Could not open your Stripe dashboard." }, { status: 502 });
  }
}