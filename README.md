# Fine Art Pet

Fine Art Pet Portraits offers custom digital portraits and **Dedicated Dog Videos**. Video orders cost **$50 USD**. Customers can submit their dog’s name, a short story for the video narrative, photos or videos, social media links, location, and optional permission to publish or tag the finished video. Paid orders are recorded in D1; private reference files are stored in R2 and shown in the admin order page linked from the notification email.

## Cloudflare Pages deployment

This repository uses **Cloudflare Pages Advanced mode**. The build packages the server Worker as `_worker.js` and serves the client assets through Pages’ `ASSETS` binding. This keeps Stripe Checkout, uploads, webhook processing, email notifications, and the admin routes while giving the project a `*.pages.dev` URL.

Use these Pages settings:

- Project name: `myfavpetartist` (or the Instagram handle you choose).
- Production branch: `main`.
- Build command: `pnpm run build:pages`.
- Build output directory: `dist/client`.
- Node.js: `>=22.13.0`; package manager: pnpm.
- Functions compatibility flag: `nodejs_compat`.

### Create and bind storage

Create a D1 database named `fineartpet-db` and an R2 bucket named `fineartpet-media`. In the Pages project, bind them as `DB` and `BUCKET` under **Settings → Functions → Bindings**.

Add these Pages build variables so the generated Wrangler configuration can run the migrations:

- `FINEARTPET_D1_DATABASE_ID`: the D1 database ID from Cloudflare.
- `FINEARTPET_R2_BUCKET_NAME`: `fineartpet-media` or the bucket name you chose.

Run these migrations in order after the D1 database exists:

```sh
pnpm install --frozen-lockfile
pnpm run build
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0000_free_spectrum.sql
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0001_real_firedrake.sql
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0002_abandoned_punisher.sql
```

### Checkout and email settings

Set these Pages production variables:

- `CHECKOUT_ENABLED=true`
- `ADMIN_NOTIFICATION_READY=true`
- `STRIPE_PRICE_ID`
- `RESEND_FROM_EMAIL`

Set these as Pages production secrets:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `RESEND_API_KEY`
- `NOTIFICATION_EMAIL`
- `ADMIN_EMAIL`

Configure the Stripe webhook endpoint as `https://myfavpetartist.pages.dev/api/stripe-webhook` after the first successful Pages deployment. Protect `/admin*` and `/api/admin/*` with Cloudflare Access and allow only the admin email before using the admin panel.

## Products

- **Fine Art Portraits — $35 per pet:** one full-body portrait and one face close-up.
- **Christmas Special — $20 per pet:** one full-body portrait and one face close-up.
- **Dedicated Dog Video — $50:** up to six JPG, PNG, WebP, MP4, or MOV reference files (50 MB total), plus fields for dog name, story/narrative, social links, location, and optional social publishing consent.
