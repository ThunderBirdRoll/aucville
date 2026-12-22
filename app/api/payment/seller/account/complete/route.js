// app/api/seller/onboard/complete/route.js
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth/[...nextauth]/route";
import { connectDB } from "../../../../../lib/db";
import User from "../../../../../schema/user";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user?.stripeAccountId) {
      return Response.json({ success: false, error: "No payout account found" }, { status: 404 });
    }

    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const r = account.requirements ?? {};

    const done =
      account.details_submitted &&
      account.payouts_enabled &&
      account.capabilities?.transfers === "active" &&
      !(r.currently_due?.length) &&
      !(r.past_due?.length);

    // Keep the DB flag in sync in both directions
    if (!!user.stripeOnboardingDone !== !!done) {
      await User.findByIdAndUpdate(user._id, { stripeOnboardingDone: !!done });
    }

    return Response.json({ success: !!done });
  } catch (error) {
    console.error("Error completing Stripe onboarding:", error.code || error.message);
    return Response.json({ error: "Failed to complete Stripe onboarding" }, { status: 500 });
  }
}