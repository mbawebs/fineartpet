# Fine Art Pet

Fine Art Pet Portraits offers custom digital portraits and **Dedicated Dog Videos**. A video order costs **$50 USD** and includes a form for dog photos or videos, social media or website links, and location. Paid orders are recorded in D1; private reference files are stored in R2 and available from the admin order page linked in the notification email.

## Hosting

This is a full-stack Cloudflare Worker project. It uses server routes for Stripe checkout, private file uploads, webhook handling, order notifications, and the admin page. Deploy it as a **Cloudflare Worker**; a static Pages build would not run those features.

### Cloudflare resources

Create a D1 database named `fineartpet-db` and an R2 bucket named `fineartpet-media`. Bind them as `DB` and `BUCKET`. Set these build variables so the generated Wrangler configuration references your resources:

- `FINEARTPET_D1_DATABASE_ID`: the D1 database ID from Cloudflare.
- `FINEARTPET_R2_BUCKET_NAME`: `fineartpet-media` or your chosen bucket name.

After the first build, apply the SQL migrations in order, using the generated Wrangler config:

```sh
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0000_free_spectrum.sql
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0001_real_firedrake.sql
npx wrangler d1 execute fineartpet-db --remote --config dist/server/wrangler.json --file drizzle/0002_abandoned_punisher.sql
```

Configure these Worker variables and secrets before accepting orders:

- Variables: `CHECKOUT_ENABLED=true`, `ADMIN_NOTIFICATION_READY=true`, `STRIPE_PRICE_ID`, and `RESEND_FROM_EMAIL`.
- Secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `NOTIFICATION_EMAIL`, and `ADMIN_EMAIL`.

Set the Stripe webhook endpoint to `/api/stripe-webhook`. Use Cloudflare Access to protect `/admin*` and `/api/admin/*`, and allow only the admin email. The app accepts Cloudflare Access identity headers for those protected routes.

Deploy with Node.js `>=22.13.0` and pnpm:

```sh
pnpm install --frozen-lockfile
pnpm run deploy
```

`pnpm run deploy` builds the Worker and publishes it with Wrangler. The Worker has `workers_dev` disabled so its admin routes cannot be reached through an unprotected `workers.dev` address. Attach a custom domain in Cloudflare and protect `/admin*` and `/api/admin/*` with Cloudflare Access before using the admin panel.

## Products

- **Fine Art Portraits — $35 per pet:** one full-body portrait and one face close-up.
- **Christmas Special — $20 per pet:** one full-body portrait and one face close-up.
- **Dedicated Dog Video — $50:** customers can upload up to six JPG, PNG, WebP, MP4, or MOV reference files (50 MB total), or provide social/profile links. The order form also accepts a location.

Video orders use Stripe Checkout with a one-time USD price. Their reference links and location are included in the admin notification email; uploaded files are available privately in the admin panel.
