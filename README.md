This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Environment variables

Besides the usual Next.js / database / Stripe / FedEx / email variables, this app needs:

- `INTERNAL_API_KEY` — shared secret for internal server-to-server calls. `/api/fedex/ship` and `/api/fedex/pickup` reject any request that doesn't send it in the `x-internal-key` header, so they can't be triggered from the browser.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH` — the single superadmin login (bcrypt hash only). Create it once with `node scripts/create-admin.js`.
- `CRON_SECRET` — `/api/fedex/track` (daily cron: auto payouts + buyer notices) only runs with `Authorization: Bearer <CRON_SECRET>`. Use `?dryRun=1` to preview what would be paid.
- `NEXT_PUBLIC_BASE_URL` — public origin of the app; internal calls and Stripe redirects are built from it.
- `STRIPE_WEBHOOK_SECRET` — used by `/api/webhooks/stripe` to verify Stripe events.

Keep `.env` out of git (it's already ignored).

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
