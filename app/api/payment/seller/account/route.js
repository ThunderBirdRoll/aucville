// app/api/payment/seller/account/route.js
import Stripe from "stripe";
import User from "../../../../schema/user";
import { connectDB } from "../../../../lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../auth/[...nextauth]/route";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Only these disabled_reason values are terminal. Others (requirements.past_due,
// requirements.pending_verification) just mean the seller still has to finish onboarding.
const TERMINAL_DISABLED = /^(rejected\.|listed$|under_review$|other$)/;

// Non-sensitive snapshot of the Stripe account, returned on every success
// response so the frontend can show exactly what is still needed.
function summarize(account) {
    const r = account.requirements ?? {};
    return {
        accountId: account.id,
        country: account.country,
        detailsSubmitted: !!account.details_submitted,
        payoutsEnabled: !!account.payouts_enabled,
        chargesEnabled: !!account.charges_enabled,
        transfersStatus: account.capabilities?.transfers ?? null,
        currentlyDue: r.currently_due ?? [],
        pastDue: r.past_due ?? [],
        eventuallyDue: r.eventually_due ?? [],
        pendingVerification: r.pending_verification ?? [],
        disabledReason: r.disabled_reason ?? null,
    };
}

export async function POST(req) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let user;
    try {
        await connectDB();
        user = await User.findById(session.user.id);
    } catch (err) {
        console.error("DB error:", err.message);
        return Response.json({ error: "Database error. Please try again." }, { status: 500 });
    }
    if (!user) {
        return Response.json({ error: "User not found" }, { status: 404 });
    }

    let stripeAccountId = user.stripeAccountId || null;
    let staleAccountId = null; // id stored in DB that Stripe no longer knows
    let summary = null;        // snapshot of the account, sent back to the client

    if (stripeAccountId) {
        try {
            const account = await stripe.accounts.retrieve(stripeAccountId);
            summary = summarize(account);
            const reason = account.requirements?.disabled_reason;

            if (reason && TERMINAL_DISABLED.test(reason)) {
                return Response.json(
                    { error: "Your payout account was disabled. Please contact support.", ...summary },
                    { status: 409 }
                );
            }

            const r = account.requirements ?? {};
            const needsInfo =
                (r.currently_due?.length ?? 0) > 0 || (r.past_due?.length ?? 0) > 0;

            const fullyDone =
                account.details_submitted && account.payouts_enabled && !needsInfo;

            if (fullyDone && !user.stripeOnboardingDone) {
                await User.findByIdAndUpdate(user._id, { stripeOnboardingDone: true });
            }

            // Nothing blocking (currently_due / past_due empty): do NOT restart onboarding.
            // If only eventually_due items remain, the seller edits them through
            // /api/payment/seller/account/update-link (Express dashboard), not from scratch.
            if (fullyDone) {
                return Response.json({ alreadyCompleted: true, ...summary });
            }
        } catch (error) {
            if (error.code === "resource_missing" || error.code === "account_invalid") {
                // Account really is gone -> safe to create a new one
                summary = null;
                staleAccountId = stripeAccountId;
                stripeAccountId = null;
            } else {
                // Transient error: do NOT create a duplicate account
                console.error("Error retrieving Stripe account:", error.code || error.message);
                return Response.json(
                    { error: "Could not reach Stripe. Please try again." },
                    { status: 502 }
                );
            }
        }
    }

    // Only create a new Stripe account if one doesn't exist yet
    if (!stripeAccountId) {
        const country = (user.address?.country || "US").toUpperCase();
        try {
            const account = await stripe.accounts.create({
                type: "express",
                email: user.email,
                country,
                capabilities: { transfers: { requested: true } },
                // Cross-border (platform in US, seller outside US) requires the
                // "recipient" service agreement. Must be set at creation time.
                ...(country !== "US"
                    ? { tos_acceptance: { service_agreement: "recipient" } }
                    : {}),
                metadata: { userId: String(user._id) }, // lets webhooks map account -> user
            });

            // Atomic guard: only save if nobody else saved an account meanwhile
            const filter = staleAccountId
                ? { _id: user._id, stripeAccountId: staleAccountId }
                : {
                      _id: user._id,
                      $or: [
                          { stripeAccountId: null },
                          { stripeAccountId: "" },
                          { stripeAccountId: { $exists: false } },
                      ],
                  };

            const saved = await User.findOneAndUpdate(
                filter,
                { stripeAccountId: account.id, stripeOnboardingDone: false },
                { new: true }
            );

            if (saved) {
                stripeAccountId = account.id;
                summary = summarize(account);
            } else {
                // A parallel request won the race: discard ours, use theirs
                await stripe.accounts.del(account.id).catch(() => {});
                const fresh = await User.findById(user._id);
                stripeAccountId = fresh?.stripeAccountId;
            }
        } catch (error) {
            console.error("Error creating Stripe account:", error.message);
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
        if (!stripeAccountId) {
            return Response.json(
                { error: "Payout account could not be set up. Please try again." },
                { status: 500 }
            );
        }

        // Account links are single-use and short-lived: always create a fresh one.
        const baseUrl = req.nextUrl?.origin || new URL(req.url).origin;

        // Optional: where to land after Stripe. Only same-site paths are allowed.
        const body = await req.json().catch(() => ({}));
        const returnTo =
            typeof body?.returnTo === "string" &&
            body.returnTo.startsWith("/") &&
            !body.returnTo.startsWith("//")
                ? body.returnTo
                : "/my-auction";

        const accountLink = await stripe.accountLinks.create({
            account: stripeAccountId,
            refresh_url: `${baseUrl}/seller/onboard/refresh`,
            return_url: `${baseUrl}/seller/onboard/complete?next=${encodeURIComponent(returnTo)}`,
            type: "account_onboarding",
        });

        if (!accountLink?.url) {
            return Response.json(
                { error: "Stripe did not return an onboarding link. Please try again." },
                { status: 502 }
            );
        }

        return Response.json({
            url: accountLink.url,
            expiresAt: accountLink.expires_at,
            alreadyCompleted: false,
            returnTo,
            ...(summary ?? {}),
        });
    } catch (error) {
        console.error("Error creating Stripe account link:", error.type, error.code, error.message);

        if (error.type === "StripeConnectionError" || error.type === "StripeAPIError") {
            return Response.json(
                { error: "Could not reach Stripe. Please try again." },
                { status: 502 }
            );
        }
        if (error.type === "StripeRateLimitError") {
            return Response.json(
                { error: "Too many attempts. Please wait a moment and try again." },
                { status: 429 }
            );
        }
        if (error.type === "StripeInvalidRequestError") {
            return Response.json(
                { error: "Stripe rejected the onboarding request. Please contact support." },
                { status: 400 }
            );
        }
        return Response.json({ error: "Failed to create Stripe account link" }, { status: 500 });
    }
}