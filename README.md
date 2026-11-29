# SNR Aurora Hotel

Next.js App Router booking website for SNR Aurora Hotel in Guntur, Andhra Pradesh. It uses the supplied hotel photos and PostgreSQL for reservations and notification jobs.

## Local setup

1. Install a supported Node.js release for the pinned Next.js version and run `npm ci`.
2. For local Docker PostgreSQL, copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD` to a randomly generated hexadecimal password and use that same password in `DATABASE_URL=postgresql://aurora:PASSWORD@127.0.0.1:5434/snr_aurora?schema=public`. Change `POSTGRES_PORT` and the URL port together if needed. Generate separate high-entropy `BOOKING_ACCESS_SECRET` and `NOTIFICATION_CRON_SECRET` values, for example with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep `.env` private. If an existing PostgreSQL database is configured, keep its connection settings and skip Compose.
3. Start Docker Desktop, then run `docker compose up -d --wait`, `npm run db:migrate`, and `npm run db:seed`. The database is bound to localhost and persisted in the Compose volume. To pause it, use `docker compose stop`.
4. Run `npm run dev` and open http://localhost:3000. If a booking form is disabled, check the server console for missing configuration, an unseeded catalog, a rejected database connection, or unapplied migrations. Run `npx prisma migrate status` to check migrations.

The seed creates the exact catalog prices and preserves inventory, occupancy, and active settings. Browser and reservation test inventory exists only in isolated test databases. Inventory begins as SQL `NULL` for each category. The hotel must supply the actual sellable inventory. Zero is a configured value and closes that category to new reservations.

## Hotel configuration and operations

- In Prisma Studio (`npx prisma studio`) or your restricted database console, set each `RoomType.inventory` to the hotel's verified quantity. Booking availability is checked on each occupied date, with checkout excluded.
- Set `RoomType.maxOccupancy` per category when verified. The booking is checked against the combined capacity when all selected categories have limits.
- Set `HOTEL_CHECK_IN_TIME` and `HOTEL_CHECK_OUT_TIME` in 24-hour IST format and `HOTEL_CANCELLATION_POLICY` to the approved guest-facing policy. Unset values are omitted.
- Keep `BOOKING_AUTO_CONFIRM=false` until the hotel authorizes confirmed reservations with unpaid payment status. Unknown inventory or a disabled confirmation policy yields a pending request. Pending requests do not reserve rooms. Known shortages return an availability error.
- Set `BOOKING_FEE_BPS` only after the hotel supplies the applicable percentage. For example, 100 basis points is 1%. Set `BOOKING_FLAT_FEE_PAISE` for an additional fixed per-booking charge. Both default to zero. The guest sees the combined fees before submitting.
- To process a pending request or cancel a booking, use `npm run booking:status -- SNR-YYYY-NNNNNN CONFIRMED` or `CANCELLED`. Confirmation checks current inventory, dates, and policy. Use the status command for these transitions so changes contend on the same PostgreSQL transaction lock. Restrict database write access to authorized staff and services.
- Set `GOOGLE_MAPS_URL` to the verified Maps place, `GOOGLE_MAPS_EMBED_URL` to its embed URL, and supply `HOTEL_CONTACT_PHONE` and `HOTEL_CONTACT_EMAIL` if available. The site otherwise displays a labeled Maps search. Public contact settings are read when building prerendered pages.
- Deploy over HTTPS and set `BOOKING_ORIGIN` to the public origin without a trailing slash. If your trusted ingress overwrites a dedicated client IP header, set `BOOKING_CLIENT_IP_HEADER` to its name. Otherwise all traffic shares the local limiter bucket. The database limits submissions to 12 per client and 100 globally per 10-minute window. Also enforce body and request limits at ingress.
- A private summary cookie grants access on the submitting browser for 30 days. Reference numbers alone grant no access. Keep the signing secret stable as rotating it invalidates existing summary access.

## Resend

In [Resend Domains](https://resend.com/docs/dashboard/domains/introduction), add a domain you control, add the DNS records Resend provides, and wait for Verified status. Create a sending-only key in [Resend API Keys](https://resend.com/docs/dashboard/api-keys/introduction). Set `RESEND_API_KEY` and `EMAIL_FROM` to a sender on the verified domain, for example `SNR Aurora Hotel <bookings@YOUR_VERIFIED_DOMAIN>`. Subscribe to `email.delivered`, `email.bounced`, and `email.failed` at `/api/webhooks/resend` and set `RESEND_WEBHOOK_SECRET` from that endpoint's signing secret. Provider acceptance and confirmed delivery have separate statuses. Pending acknowledgments and confirmed messages are separate jobs.

## Meta WhatsApp Cloud API

Create a WhatsApp Business account and sender using [Meta's WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/). Configure the sender phone-number ID, supported Graph API version, system-user token with WhatsApp messaging permission, and manager recipient (international digits with country code). Obtain the manager's consent and use a manager-controlled account authorized to receive booking details.

Create two utility templates in WhatsApp Manager. Use the body below with `NEW BOOKING REQUEST` for one and `BOOKING CONFIRMED` for the other. Add representative sample values for each positional variable, submit both for approval, and configure their exact approved names and locale using `WHATSAPP_PENDING_TEMPLATE_NAME`, `WHATSAPP_CONFIRMED_TEMPLATE_NAME`, and `WHATSAPP_TEMPLATE_LANGUAGE`. Replace legacy templates with the 15-position version before enabling real delivery.

```
SNR AURORA HOTEL
NEW BOOKING REQUEST

Booking ID: {{1}}

GUEST DETAILS
Name: {{2}}
Phone: {{3}}
Email: {{4}}

STAY DETAILS
Check-in: {{5}}
Check-out: {{6}}
Nights: {{7}}
Adults: {{8}}
Children: {{9}}

ROOM DETAILS
{{10}}

Total Amount: {{11}}
Payment Status: {{12}}
Booking Status: {{13}}
Special Requests: {{14}}
Booking Time: {{15}}
SNR Aurora Hotel, Guntur
```

The room variable includes each category, quantity, nightly price, and subtotal, with categories separated by a pipe inside the single template field. Subscribe to WhatsApp message status webhooks at `/api/webhooks/whatsapp` and supply `WHATSAPP_APP_SECRET` and `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.

## Notification worker

Run `npm run notifications:run` for one pass or `npm run notifications:run -- --watch` to poll every minute in a supervised process. For deployment, run that command every minute through your process scheduler or call `POST /api/internal/notifications` every minute using `Authorization: Bearer <NOTIFICATION_CRON_SECRET>`. A new booking also triggers an immediate background attempt. Jobs and outcomes survive request interruptions. Resend uses a stable per-job idempotency key within its provider window. WhatsApp retries definitive transient rejections. Ambiguous WhatsApp outcomes are recorded as `UNKNOWN` for staff review, since blindly retrying could duplicate a message.

Set `NOTIFICATION_DEV_MOCK=true` in development to record `MOCK` when credentials are absent. Production records `UNCONFIGURED` in that case. After fixing configuration, staff can requeue the relevant `UNCONFIGURED` jobs by setting status to `QUEUED`, scheduling `nextAttempt` for now, and supplying any missing recipient. Review `UNKNOWN` and `ACCEPTED` jobs against provider records before considering any manual resend. Limit database and provider dashboard access to staff who need it.

## Checks

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. The automated reservation suite uses a temporary embedded PostgreSQL test instance. Browser checks target mobile, tablet, and desktop. After building, install Chromium with `npx playwright install chromium` and run `npm run test:browser`. You can set `PLAYWRIGHT_CHANNEL=msedge` or `chrome` to use an installed browser. Test live provider credentials and concurrent reservations against your deployment's PostgreSQL service before opening public bookings.

## Coupons

Manage coupons only through Prisma Studio (`npx prisma studio` on a trusted workstation) or an authenticated database console. Open the Coupon table and create a row with `active=false`, then review the terms before enabling it. There is no public coupon management endpoint.

- Enter a unique uppercase `code` of 2–32 characters. Use ASCII letters, digits, underscores, or hyphens. Start with a letter or digit. Guest input is trimmed and uppercased.
- Set `discountType` to `PERCENTAGE` with `discountValue` in basis points (1000 represents 10%), or to `FIXED` with the value in paise (50000 represents ₹500). These are examples.
- Set `minSubtotal` and optional `maxDiscount` in paise. Supply `startsAt` and `expiresAt` as UTC instants. The start is inclusive and expiry is exclusive.
- Optionally set a positive `usageLimit`. Leave `usedCount` at its default and let the booking service maintain it. Activate or deactivate via `active`. Keep historical coupons for reporting. Change a limit only to a value at least as high as its current usage.

The server first calculates the original room subtotal from database nightly rates, room quantities and nights. It calculates the percentage charge on that original subtotal and adds the existing fixed fee. It rounds the percentage discount to the nearest paise, caps either discount type at the configured maximum and at the original room subtotal, and then computes `subtotal - discount + fees`. The original fee basis and fee policy are unchanged.

The preview consumes no use. A successful pending booking reserves one use immediately. Confirmation finalizes that same use. Cancellation through the booking status command releases exactly one use for either a pending or confirmed booking and retains its billing snapshot. Pending usage remains held until staff cancel or confirm the booking. Changing or disabling a coupon affects future bookings. Existing bookings retain their stored totals. Test codes are initialized solely in isolated automated test databases.

For WhatsApp coupon notifications, submit new billing templates for both pending and confirmed bookings. Copy each existing 15-position template, relabel position 11 as **Final payable amount**, and append the following after the booking time:

```
Original room subtotal: {{16}}
Applied coupon: {{17}}
Coupon discount: {{18}}
Taxes and fees: {{19}}
```

Set the approved names in `WHATSAPP_PENDING_BILLING_TEMPLATE_NAME` and `WHATSAPP_CONFIRMED_BILLING_TEMPLATE_NAME`. Configured billing templates are used for all bookings of their respective status. Existing templates continue serving bookings without coupons until their billing replacements are configured. Coupon WhatsApp jobs awaiting template configuration use the existing unconfigured status and may be requeued after approval.
