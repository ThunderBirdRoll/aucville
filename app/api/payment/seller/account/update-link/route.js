// app/api/payment/seller/account/update-link/route.js
import Stripe from "stripe";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth/[...nextauth]/route";
import User from "../../../../../schema/user";
import { connectDB } from "../../../../../lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const user = await User.findById(session.user.id);
  if (!user?.stripeAccountId) {
    return Response.json({ error: "No payout account found" }, { status: 404 });
  }

  try {
    const account = await stripe.accounts.retrieve(user.stripeAccountId);
    const r = account.requirements ?? {};

    const blocking =
      !account.details_submitted ||
      (r.currently_due?.length ?? 0) > 0 ||
      (r.past_due?.length ?? 0) > 0;
    const extraDue = r.eventually_due ?? [];

    // Nothing left to add -> no form needed
    if (!blocking && extraDue.length === 0) {
      return Response.json({ alreadyCompleted: true, mode: "none" });
    }

    const baseUrl = req.nextUrl?.origin || new URL(req.url).origin;
    const body = await req.json().catch(() => ({}));
    const returnTo =
      typeof body?.returnTo === "string" &&
      body.returnTo.startsWith("/") &&
      !body.returnTo.startsWith("//")
        ? body.returnTo
        : "/my-auction";

    // Stripe's hosted form only asks for fields that are still outstanding;
    // everything already submitted is skipped (not asked again from the start).
    //  - blocking: default collection (currently_due)
    //  - only eventually_due left: ask for exactly those extra fields
    const accountLink = await stripe.accountLinks.create({
      account: user.stripeAccountId,
      refresh_url: `${baseUrl}/seller/onboard/refresh?next=${encodeURIComponent(returnTo)}`,
      return_url: `${baseUrl}/seller/onboard/complete?next=${encodeURIComponent(returnTo)}`,
      type: "account_onboarding",
      ...(blocking ? {} : { collection_options: { fields: "eventually_due" } }),
    });

    return Response.json({
      url: accountLink.url,
      mode: blocking ? "onboarding" : "extra-info",
      remaining: blocking
        ? [...(r.currently_due ?? []), ...(r.past_due ?? [])]
        : extraDue,
    });
  } catch (err) {
    console.error("Error creating account update link:", err.type, err.code, err.message);
    return Response.json({ error: "Failed to create update link" }, { status: 502 });
  }
}