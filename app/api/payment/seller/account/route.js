// app/api/seller/onboard/route.js
import Stripe from "stripe";
import User from "../../../../schema/user";
import { connectDB } from "../../../../lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../auth/[...nextauth]/route";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(req) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user) {
        return Response.json({ error: "User not found" }, { status: 404 });
    }
    let email = user.email;
    let sellerId = user._id;

    let stripeAccountId = user.stripeAccountId;

    if (stripeAccountId) {
        try {
            const account = await stripe.accounts.retrieve(stripeAccountId);

            console.log("Retrieved Stripe account:", account);

            if (account.requirements?.disabled_reason) {
                return Response.json(
                    { error: "Your payout account was disabled. Please contact support." },
                    { status: 409 }
                );
            }


            const stillNeedsInfo = (account.requirements?.eventually_due?.length ?? 0) > 0;

            if (account.details_submitted && account.payouts_enabled && !stillNeedsInfo) {
                return Response.json({
                    alreadyCompleted: true,
                });
            }
            console.log("Stripe account requirements:", account.requirements?.eventually_due?.length ?? 0);



        } catch (error) {
            console.error("Error retrieving Stripe account:", error);
            stripeAccountId = null;
        }
    }


    // Only create a new Stripe account if one doesn't exist yet
    if (!stripeAccountId) {
        const country = (user.address?.country || "US").toUpperCase();
        try {
            const account = await stripe.accounts.create({
                type: "express",
                email,
                country,

                capabilities: {
                    transfers: { requested: true },
                },
            },
                // include country so a failed attempt doesn't poison retries
                // with a cached idempotency response after the address is fixed
                { idempotencyKey: `acct-create-${user._id}-${country}` }
            );

            stripeAccountId = account.id;

            await User.findByIdAndUpdate(
                sellerId,
                { stripeAccountId },
                { new: true }
            );
        }
        catch (error) {
            console.error("Error creating Stripe account:", error);
            // Cross-border accounts (e.g. PK) need payouts enabled on the platform.
            // Give the seller a clear, actionable message instead of a generic 500.
            if (/service agreement|cross-border|not supported/i.test(error.message || "")) {
                return Response.json(
                    { error: `Payout setup isn't available for country ${country} yet. Please use a US address (or contact support).` },
                    { status: 400 }
                );
            }
            return Response.json({ error: "Failed to create Stripe account" }, { status: 500 });
        }
    }

    try {
        // Generate onboarding link (works for both new and existing accounts)
        // Use the actual site origin so Stripe redirects back to the live domain.
        // (NEXT_PUBLIC_BASE_URL in dev is localhost and would break production.)
        const baseUrl = req.nextUrl?.origin || new URL(req.url).origin;
        const accountLink = await stripe.accountLinks.create({
            account: stripeAccountId,
            refresh_url: `${baseUrl}/seller/onboard/refresh`,
            return_url: `${baseUrl}/seller/onboard/complete`,
            type: "account_onboarding",
        });
        return Response.json({ url: accountLink.url });

    } catch (error) {
        console.error("Error creating Stripe account link:", error);
        return Response.json({ error: "Failed to create Stripe account link" }, { status: 500 });
    }


}