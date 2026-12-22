// app/api/seller/is-seller/route.js
import Stripe from "stripe";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";
import { connectDB } from "../../../lib/db";
import Auction from "../../../schema/auction";
import User from "../../../schema/user";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const [hasAuction, user] = await Promise.all([
    Auction.exists({ owner: session.user.id }),
    User.findById(session.user.id).select("stripeAccountId"),
  ]);

  let needsPayout = !!hasAuction && !user?.stripeAccountId;
  let needsMoreInfo = false;
  let payoutsReady = false; // onboarding finished -> can open Stripe dashboard

  if (user?.stripeAccountId) {
    try {
      const account = await stripe.accounts.retrieve(user.stripeAccountId);

      if (hasAuction && !account.details_submitted) {
        // Started onboarding but never finished -> "Set up payouts" banner
        needsPayout = true;
      } else {
        // eventually_due also contains currently_due and past_due
        needsMoreInfo = (account.requirements?.eventually_due?.length ?? 0) > 0;
        payoutsReady = !!(account.details_submitted && account.payouts_enabled);
      }
    } catch (err) {
      console.error("Error retrieving Stripe account for requirements check:", err.code || err.message);
      // fail silently — don't block the whole route on a Stripe hiccup
    }
  }

  return Response.json({ needsPayout, needsMoreInfo, payoutsReady });
}