<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/onlyprints-light.svg">
    <img src="public/brand/onlyprints.svg" alt="OnlyPrints" width="290" height="44">
  </picture>
</p>

# OnlyPrints

[![Production deployment](https://github.com/tushgaurav/onlyprints/actions/workflows/production.yml/badge.svg?branch=main)](https://github.com/tushgaurav/onlyprints/actions/workflows/production.yml)

A 3D-printing, prototyping and design shop: an interactive three.js studio, an STL
order flow with instant estimates (several files per order, each with its own
print settings, plus links to models on Printables, Thingiverse and similar
sites), a custom project request for Design & CAD, Prototyping and Engineering
Samples (a brief with photos, sketches, drawings or CAD attached, quoted by the
shop), a products page of made-to-order items the shop edits itself, customer
accounts, guest checkout and an admin dashboard. Next.js 16
(App Router, plain JavaScript), Turso (libSQL) with Drizzle ORM, and Better Auth.

## Setup

1. Install dependencies: `npm install` (Node 22+; scripts use `--env-file`).
2. Copy `.env.example` to `.env.local` and fill in:
   - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`: your Turso database.
   - `BETTER_AUTH_SECRET` (generate with `openssl rand -base64 32`) and
     `BETTER_AUTH_URL` (`http://localhost:3000` locally).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`: the admin account the seed creates.
   - `S3_BUCKET`, `S3_REGION` and an access key (`S3_ACCESS_KEY_ID`,
     `S3_SECRET_ACCESS_KEY`) for a private S3 bucket. Uploaded STLs are stored
     there. The key needs `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`
     and `s3:ListBucket` on the bucket (without `ListBucket`, S3 answers "access
     denied" instead of "not found" for an expired upload). Set `S3_ENDPOINT`
     to use R2 or MinIO instead of AWS. Reference files customers attach
     (photos, drawings, CAD) are stored in the same bucket.
   - Optional `DEMO_CUSTOMER_PASSWORD` for the seeded demo customers.
3. Let the site upload to the bucket: `npm run s3:setup -- http://localhost:3000`
   (in production, pass the site's address too). See the script table below.
4. Create the tables: `npm run db:migrate`
5. Seed the catalog, admin and demo data: `npm run db:seed` (safe to re-run; it
   only fills in missing rows, so catalog edits survive).
6. Start the app: `npm run dev` and open http://localhost:3000.

`.env.local` is gitignored. Never commit it.

### Database scripts

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm run db:generate` | Generate a migration in `drizzle/` after editing the schema |
| `npm run db:migrate`  | Apply migrations to the Turso database                    |
| `npm run db:seed`     | Seed catalog, settings, admin, demo customers and orders  |
| `npm run db:seed -- --reset-catalog` | Put the catalog and pricing back to the seeded values |
| `npm run db:seed:products` | Add only the starter products, and only when there are none (no demo customers or orders) |
| `npm run db:studio`   | Browse the database with Drizzle Studio                   |
| `npm run s3:setup -- <site> …` | Allow those sites to upload to the bucket (CORS) and delete unordered uploads after a day. Needs bucket-config permissions the app's key may not have |
| `npm run files:to-s3` | Move STLs stored in Turso by older versions to S3 (run once after deploying) |

## Accounts

- **Admin:** sign in at `/signin` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then open
  `/admin`. Non-admins get a 404 there.
- **Demo customers:** `demo@onlyprints.test` and `rohan@onlyprints.test`, password
  `demo-customer-123` (or `DEMO_CUSTOMER_PASSWORD`). They have saved addresses and
  orders. Seeded orders use references `OP-5EED0001` to `OP-5EED0018`, and seeded
  project requests `OP-5EED0019` to `OP-5EED0021`. Guest
  orders can be tracked at `/orders/track` with the reference and checkout email,
  for example `OP-5EED0002` with `ananya@example.com`.

New accounts get a verification email but can sign in before verifying, and
`/forgot-password` sends a reset link (see [Emails](#emails)). Payment isn't collected: orders are saved and the shop
confirms the price before printing.

## Managing the catalog

Everything a customer chooses from on `/order` is edited at `/admin/catalog`:

- **Materials:** name, short description, price per gram, an optional
  compare-at price (shown struck through), density, which colors it comes in,
  order, and whether it's offered. The drawer shows what a reference print
  (the sample twist vase) costs now and after saving.
- **Colors:** name, hex (picker or pasted), translucent, which materials stock
  it, order, offered. The swatch preview uses the same check-mark contrast rule
  as the order page.
- **Layer heights:** name, height in mm, price multiplier, which one is
  preselected, order, offered.
- **Pricing and rules:** setup fee, shipping and the free-shipping threshold,
  infill range, step and default, maximum quantity and upload size, plus two
  pieces of order-page text: a notice banner (holidays, delays) and the note
  under the checkout button.

An order can carry up to `MAX_MODELS` models (10, set in `lib/pricing.js`):
uploaded STLs, links to model pages, or both. Each model has its own material,
color, layer height, infill and quantity; the upload size limit and the setup
fee apply per file, and shipping is worked out once on the combined subtotal.

Model links come from Printables, Thingiverse, MakerWorld, Cults, MyMiniFactory
and Thangs (`lib/model-links.js` lists the sites and the model-page URL each one
uses). The shop never fetches those pages: a linked model has no price on the
order page or in the order's totals, and the shop downloads it from the admin
order page ("Open on Printables") and prices it on the call it already makes to
confirm every order.

Rules the server enforces: prices are positive, names are unique, an offered
material needs at least one offered color, and anything used by an order can't
be deleted, only hidden. Orders store their own price snapshot, so edits only
affect new orders. The first offered material and its first color are
preselected on the order page, so reorder to change the default.

## Products

`/products` lists the made-to-order things the shop offers (head busts from
photos, 3D printed business cards, keychains, QR stands, planters and so on),
with category filters and a page per product at `/products/<slug>`. Products
have no prices: "Request This Product" opens the project request form for that
product (`/order/project?product=<slug>`), and the shop calls with a quote as
for any other request. The order is a project request with service "Product
Order" that keeps the product's name, so it reads the same in the admin, on the
customer's order page and in the emails.

Everything on those pages is edited at `/admin/products`:

- **Add, edit, hide or delete** a product: name, category, summary,
  description, what the customer sends, what they can choose, material and
  "Ready in". The two lists are typed one entry per line. Products with the
  same category share a filter; a new category is just a new name.
- **Picture**: upload a photo, or use a built-in drawing (pick one and its
  color), which shows whenever a product has no photo. Photos are shrunk in the
  browser, stored in the private bucket under `products/` and served from
  `/api/product-images/<id>`.
- **Order and featured**: the arrows set the order of the cards. The first two
  products marked Featured get the large cards at the top.
- **Address**: a product's address is made from its first name and never
  changes, so links survive a rename. A hidden product's page shows "not found".

Saves show on the storefront straight away; rows written to the database any
other way (the seed) show within five minutes. `npm run db:seed` adds 14 starter
products to an empty list (`scripts/product-seed.js`); after that the list is
yours, and a re-seed leaves it alone. To add them to a database without the
demo data, run `npm run db:seed:products`. Their "Ready in" times are starting
points, so check them against your own turnaround.

The starter products come with photos (`public/product-photos/<slug>.webp`,
4:3). They are stand-ins collected from the web, with no license cleared:
replace each with a photo of your own work before relying on them, either with
"Replace Photo" in the admin or by saving your photo over the file.

To add a drawing: draw it in `app/products/ProductArt.js` and list it in
`productArts` in `lib/products.js`.

## Services and project requests

`/services` describes what the shop makes. Customers with a printable file use
`/order`; everyone else sends a brief at `/order/project` (`?service=design`,
`prototype` or `samples` preselects one): what they need, how many, timeline,
budget, material, size, reference links and up to 10 reference files. The
services, their wording and the form's choices live in `lib/services.js`.

`/llms.txt` (`app/llms.txt/route.js`) is a Markdown summary of the site for
language models, built from the services, the products, the catalog's
materials, the articles and the policy terms, so it changes when they do.

The shop reads the brief, calls the customer and sets a price on the order page
in `/admin` ("Set a quote"). The quote and its note appear on the customer's
order page and timeline; status moves on as for print orders, with project
wording (Request received → Quote accepted → In progress → Shipped →
Delivered). A quote can also be set on a print order, for example after pricing
linked models. Print orders can carry reference files too, next to the notes on
the Review step.

## Articles

`/articles` lists the shop's writing about 3D printing, newest first, with a
page per article at `/articles/<slug>`. Articles are MDX files in
`content/articles/`: add a file, list it in `content/articles/index.js`, and
deploy. [content/articles/README.md](content/articles/README.md) covers the
fields at the top of a file, the components it can use (a printer's card, a
software project's facts, a family tree, a sliceable model, photos, bar charts,
notes and tables) and the voice.

- **Pages**: `app/articles/`. Everything is static. The "On This Page" list and
  the reading time come from the text itself (`content/remark-outline.js`, set
  up in `next.config.mjs`).
- **Photos**: `content/articles/photos/`. Each article has one for its card and
  the top of the page, and can have more in the text. Only use ones that are
  free without a credit (Unsplash, CC0, public domain) or your own.
- **Prices go stale**: the printer guide's were checked on 28 December 2026 and
  the filament guide's on 29 December 2026. When you check them again, update
  the prices, the dates in the text and `updated` at the top.

## Print again

A signed-in customer can order a past print order again from its page in
`/account` ("Print Again"). It opens `/order?again=<reference>` with the same
models and print settings filled in, priced at today's rates, and the customer
can change anything or add models before checking out. Stored STLs aren't
uploaded again: the page downloads each one from `/api/models/<file id>` for
the preview and estimate, and the new order points at the same stored file.
Linked models come back as links. If a file is gone or the shop no longer
offers a material, color, layer height or infill, the page says so and picks
the default. On the admin order page, a model the customer has ordered before
links to those orders ("Also ordered in").

Every save calls `updateTag('catalog')`, so the order page shows the change on
the next load. `npm run db:seed -- --reset-catalog` writes the database
directly and can't reach a running app's cache: save anything in
`/admin/catalog` afterwards (or clear `.next/cache` and restart) to see it.

## Cancellations

Customers cancel their own orders from the order's page, in `/account` or on
`/orders/track`, following the Cancellation & Refund Policy. The rules are
`cancelRule` in `lib/status.js`; change them together with `/refunds`.

| | Cancel themselves | Told to write to us | No panel |
| --- | --- | --- | --- |
| Print order | Placed, Confirmed | Printing | Shipped, Delivered, Cancelled |
| Project request | Request Received | Quote Accepted, In Progress | Shipped, Delivered, Closed |

- **What happens**: the order moves to Cancelled, with the customer's optional
  reason on its timeline. They get the Order Cancelled email, and the shop gets
  one at the address customers reply to (`SES_REPLY_TO`, or `SES_FROM`).
- **In the admin**, the order page says the customer cancelled it and why.
  Choose a status to reopen it. Payments aren't tracked here, so for an order
  that was already confirmed, check whether it was paid and refund it by hand.
- **Two changes at once**: every status change is saved only if the order still
  has the status it was read with, and the admin's buttons also send the status
  they showed. So "Start Printing" on a page opened before the customer
  cancelled is refused, and the page refreshes.

Reasons and who cancelled are stored in `order_events`, so this needs no
migration.

## Reviews

Customers review delivered orders, and the reviews go on `/reviews` and on the
product pages.

- **Asking**: the Delivered email has five tappable stars, each a link to the
  order's review page with that rating chosen. A delivered order's page in
  `/account` and on `/orders/track` has the same stars, and later the review
  with a link to edit it.
- **The review link** is `/reviews/write/<reference>?key=<key>`. The key is an
  HMAC of the reference (`lib/review-key.js`), so guests can review without an
  account and nobody can review an order that isn't theirs. It never expires,
  and it only works once the order is delivered. The secret is `REVIEW_SECRET`
  when set, otherwise `BETTER_AUTH_SECRET`; changing it turns off the links in
  emails already sent.
- **Writing**: stars (required), what stood out (tags), what they'd tell other
  customers, up to 4 photos, the name to show (first name and an initial by
  default) and whether to show their city. Photos are shrunk in the browser to
  1600 px plus a 480 px thumbnail, posted to `POST /api/reviews` (a route
  handler, because server actions take 1 MB at most), stored in the private
  bucket under `reviews/` and `reviews/thumbs/`, and served from
  `/api/review-photos/<id>`. The same link edits the review later.
- **What's public**: the name and city the customer chose, never their email,
  file names or project titles. A review of a product request names the
  product; a print order shows "Custom print" with its materials and colors; a
  project shows its service.
- **Moderation** at `/admin/reviews`: reviews go live as soon as they're
  posted. Hide takes one off the reviews page and the product pages (its photos
  stop loading for everyone but admins), and Show on Site puts it back. A reply
  shows under the review, from OnlyPrints. The admin order page shows the
  order's review, or its review link while there's none.

Reviews need migration `0006_reviews` (`npm run db:migrate`). Until it runs,
the pages show no reviews and the form says it can't take them yet, so a
deploy ahead of the migration doesn't break anything.

## Order notifications

`/admin/notifications` holds the addresses the shop emails when an order or a
project request comes in. Add up to 10 (any address, it doesn't need an
account), switch one off without removing it, or send it a test. Everyone who
is switched on gets their own email with the customer's contact details, what
they asked for, the shop's estimate and a link to the order in the admin. With
nobody on the list, no email goes to the shop.

The emails go after the checkout response, next to the customer's Order
Received, so a failed one is only logged: use "Send Test" after adding an
address. While the SES account is in the sandbox, each address has to be
verified in SES first. Cancellation emails don't use this list, they go to the
address customers reply to (see [Cancellations](#cancellations)).

The list needs migration `0007_notification_recipients` (`npm run db:migrate`).
Until it runs, orders go through as before, nobody is notified and the page
says what's missing.

## Emailing customers

`/admin/emails` sends one email to many people: paste a
[React Email](https://react.email) template, tick who gets it, send a test to
yourself, then send. Everyone with an account or an order is on the list, once
per address (blocked accounts are left out), and each person gets their own
copy, so nobody sees the other addresses.

- **The template** is a component with a default export. It is only given
  `name`, the person's full name. It can import from `react`, `react-email`
  (or `@react-email/components`) and the shop's `./_components/Layout` and
  `./_components/Order`, so a file from `emails/` such as `new-year.js` works as
  it is. A `subject` on the component fills in the subject. TypeScript works too.
- **Where it runs.** Never on the server: the browser renders it in a sandboxed
  frame (`app/email-sandbox`) with no access to the admin's session or the
  network, and sends the finished HTML. The policy is in `next.config.mjs`.
  `next dev` can't load a page with no origin, so there the frame keeps the
  site's origin and only the network rules apply.
- **The log** keeps every email and test: the subject, the template, who sent
  it, and for each person the result, the error if it failed, and exactly what
  they got. "Use Again" starts a new email from an old one. Order and account
  emails aren't in it.
- **Sending** goes one by one, in steps of a few seconds, while the page is
  open. Everything is saved before the first one goes, so if the page is closed
  the log offers "Send the Rest", and "Try Again" for the ones that failed.
  Nobody is sent the same email twice. Up to 500 people per email.
- **"Sent" means SES accepted it.** In the SES sandbox, unverified addresses
  fail and the log says so.

There is no unsubscribe link or list of people who asked not to be emailed yet,
so leave them unticked by hand.

The log needs migration `0008_mailings` (`npm run db:migrate`). Until it runs,
the page says what's missing; nothing else is affected.

## Policy pages

Payment providers (Razorpay and others) review a site's policies before they
activate an account. `/terms`, `/privacy`, `/refunds` (cancellation and
refunds), `/shipping` (shipping and delivery) and `/contact` live in
`app/(policies)/`, one folder per page, on the frame in `Policy.js`. The footer
links to all five, and sign-up and both order forms say that going ahead
accepts the terms.

- `lib/business.js`: the shop's public details (legal name, email, phone,
  address, GSTIN, grievance officer, the city whose courts hear disputes).
  The pages leave out whatever is empty, so fill these in before applying to a
  provider: they compare them with the business's registration.
- `lib/policies.js`: the list of pages, and the numbers the pages promise
  (days to report a problem, refund, dispatch and delivery times). Change a
  number there and every page that quotes it follows.
- Each page passes `updated`, its "Last updated" date, to `Policy`. Change it
  when the wording changes.

## Emails

Templates live in `emails/`, one file per email, built from
[React Email](https://react.email) components (imported from `react-email`).
Like the rest of the app they're `.js` files with JSX. The preview server
ignores folders that start with `_`, so shared pieces live in
`emails/_components/`: `Layout.js` (the receipt-style frame, colors, headings,
buttons, grey fact panels), `Order.js` (the status track, item rows, totals,
project brief) and `OrderUpdate.js` (the body of every status email).

| Template | Sent when | Props |
| --- | --- | --- |
| `verify-email.js` | Sign-up (Better Auth, `lib/auth.js`) | `{ name, email, url }` |
| `reset-password.js` | `/forgot-password` (Better Auth) | `{ name, email, url }` |
| `order-received.js` | An order or project request comes in (`lib/checkout.js`, `lib/projects.js`) | `{ order, orderUrl? }` |
| `order-confirmed.js`, `order-printing.js`, `order-shipped.js`, `order-delivered.js`, `order-cancelled.js` | The admin changes the order's status, with "Email the customer" on. A customer cancelling also sends `order-cancelled.js` | `{ order, note?, orderUrl? }` |
| `shop-order-cancelled.js` | A customer cancels their own order or request. Goes to the shop, next to the customer's `order-cancelled.js` | `{ order, adminUrl }` |
| `shop-order-received.js` | An order or project request comes in. Goes to each address switched on at `/admin/notifications` (`shop-request-received.js` only previews a request) | `{ order, adminUrl }` |
| `shop-notification-test.js` | "Send Test" at `/admin/notifications` | `{ adminUrl }` |
| `new-year.js` | By hand: paste it at `/admin/emails` (see [Emailing customers](#emailing-customers)) | `{ name?, sender? }` |
| `message.js` | The admin adds a note alone, or writes from "Email Customer" | `{ subject, body, name?, heading?, order?, action?, sender? }` |

`order` is what `toCustomerView` in `lib/orders.js` returns, plus the
contact's `name` and `email`. The copy follows `order.status` and `order.kind`,
so the status emails also cover project requests (`request-received.js` only
previews one). `note` defaults to the note on the event that set the status,
which is where the admin puts the courier and tracking number. `orderUrl`
defaults to guest tracking. Each template has a `subject` (a string, or a
function of its props or order).

Images are PNGs in `public/email/` (Gmail and Outlook don't show SVG), linked
absolutely from `BETTER_AUTH_URL` (or `EMAIL_ASSET_URL`), so they only load in
an inbox once the site serving them is live. `emails/static` links to the same
folder for the preview server. Emails already sent keep loading their images
from there, so replace an image under a new name and keep the old file:
`onlyprints-mark.png` (the monogram in a 30 × 30 square) is what emails sent
before the 2027 logo show; `onlyprints-op.png` is the current one.

On a phone the fact panels stack, the header label shrinks, and the status
track is a list (one step a row) instead of a line. One `<style>` block in
`Layout.js` does the switching, with media queries at 480px. Some clients drop
`<style>` (the Gmail app on a non-Gmail account, Outlook for Windows), so the
list is what the HTML shows by default and the line is the upgrade: an email
has to read well on a phone without the block.

- **Preview:** `npm run email:dev` and open http://localhost:3001. Each
  template renders with its `PreviewProps` and reloads on save. To add one,
  create `emails/<name>.js` with a default export and `PreviewProps`.
- **Send from server code:** `sendEmail({ to, subject, template })` in
  `lib/email.js` (server-only) renders the template to HTML and plain text and
  sends both through Amazon SES (`lib/ses.js`). `renderEmail(element)` returns
  `{ html, text }` without sending.

```js
import { sendEmail } from '@/lib/email'
import VerifyEmail from '@/emails/verify-email'

await sendEmail({ to: user.email, subject: 'Verify Your Email', template: <VerifyEmail name={user.name} url={url} /> })
```

- **Settings:** the `SES_*` variables in `.env.example`. The `SES_FROM` domain
  must be verified in `SES_REGION`, and the key needs `ses:SendEmail`. Without
  `SES_FROM`, development prints each email (with its links) to the server log
  instead of sending it. Production throws.
- **Check the setup:** `npm run email:test -- you@example.com` sends one plain
  test email and explains the usual SES errors. While the SES account is in the
  sandbox it can only send to verified addresses and to the simulator
  (`success@simulator.amazonses.com`, `bounce@…`, `complaint@…`).

Better Auth sends the verification email on sign-up and the reset email from
`/forgot-password`, after the response (`advanced.backgroundTasks` with Next's
`after()`), so a failed send is logged rather than shown to the user.

The order emails are sent from `lib/customer-emails.js`. Each send loads the
order again, so the email shows what was just saved, and takes the address
from the order or account, never from a form. Links go to
`/account/orders/<ref>` for orders placed signed in and to guest tracking
otherwise.

- **Order Received** goes after the checkout response (`after()`), like the
  account emails: a failed send is logged and the order still goes through.
  The shop's own notification goes with it, see
  [Order notifications](#order-notifications).
- **Status changes:** the order page's status panel has an "Email the
  customer" switch, on by default. With it on, a new status sends that
  status's email (quoting the note, so put the courier and tracking number
  there), and a note on its own sends a message with the note. The
  dashboard's one-click buttons always email. The change is saved first; if
  the email fails, the admin gets an error toast and the change stays.
- **Email Customer** (order page and customer page) opens a drawer to write
  to that customer with `message.js`: subject, optional heading, message,
  signature, and on an order a "View Your Order" button. A failed send shows
  in the drawer and keeps the draft. Replies go to `SES_REPLY_TO`, or to
  `SES_FROM` when it isn't set, so point one of them at a mailbox someone reads.

## Production deployments

Amplify builds and deploys `main` to [onlyprints.site](https://onlyprints.site).
The [Production workflow](.github/workflows/production.yml) waits for the matching
commit and records the result in [GitHub Deployments](https://github.com/tushgaurav/onlyprints/deployments).
Re-running the check only reads deployment status. It never triggers a build.

The `production` environment supplies `AMPLIFY_STATUS_ROLE_ARN` for GitHub OIDC.
The role only needs `amplifygen3:ListDeploymentsForEnvironment` on the
`onlyprints` app’s `production` environment in `us-east-1`.

## Architecture

- `db/schema.js`: Drizzle schema. Better Auth tables (`user`, `session`,
  `account`, `verification`), catalog (`materials`, `colors`, `material_colors`,
  `qualities`, single-row `settings`), `orders`, `order_items`, `order_events`,
  `addresses`, `reviews` and `review_photos`, `notification_recipients`, and `files` for STL uploads
  (`file_chunks` holds the bytes of files from before the move to S3). `db/index.js` is the
  server-only client; `db/client.js` is shared with scripts.
- `lib/catalog.js`: `getCatalog()` (cached, tag `catalog`) and `loadCatalog()`
  (uncached, used at checkout) return a plain object of active materials, colors,
  qualities and settings. After editing catalog tables, call
  `updateTag('catalog')` in the server action.
- `lib/catalog-admin.js`: server-only reads and validated writes for the
  catalog editor (all rows including hidden ones, order-usage counts). It throws
  `CatalogError` with per-field messages; `app/admin/catalog/actions.js` wraps
  each write with `assertAdmin()` and `updateTag('catalog')`.
- Products: `lib/products.js` (pure: the drawings, limits and addresses),
  `lib/product-data.js` (`getProducts()`, cached with tag `products` and for
  five minutes; it answers an empty list when the `products` table isn't there
  yet, so a deploy ahead of its migration doesn't take the pages down) and
  `lib/products-admin.js` (validated writes and photo storage, reusing the
  catalog editor's form helpers). `app/admin/products/actions.js` wraps each
  write with `assertAdmin()` and `updateTag('products')`. `/products` and
  `/products/[slug]` are static pages rebuilt on those saves. A product request
  is a project order with `service = 'product'` and `details.product =
  { slug, name }` (`lib/projects.js`).
- Reviews: `lib/reviews.js` (pure: ratings, tags, limits, the page's summary
  and filters), `lib/review-key.js` (the signed review links) and
  `lib/review-data.js` (`getPublishedReviews()`, cached with tag `reviews` and
  for five minutes, the review form's validated save, and the admin's list,
  hide and reply). `POST /api/reviews` and `app/admin/reviews/actions.js` call
  `revalidateTag`/`updateTag('reviews')` after each write.
- Notifications: `lib/notifications.js` (who is emailed about new orders;
  validated writes, `NotificationError` with per-field messages) and
  `app/admin/notifications/actions.js`. `notifyOrderReceived` in
  `lib/customer-emails.js` reads the list and sends.
- `lib/pricing.js`: pure pricing math shared by the browser estimate and the
  server. `lib/stl.js`: pure STL parser (binary and ASCII) used by both, so the
  server re-measures every upload.
- Placing an order uploads the STLs straight from the browser to S3, so they
  never pass through the app server (no request-size limits, at any host).
  `POST /api/uploads` returns one signed PUT link per file
  (`uploads/<upload id>`, valid 15 minutes, exactly the declared size, so S3
  enforces the upload limit), and `app/order/upload.js` uploads to them with
  progress. A retry after a failed order reuses the uploads.
- `POST /api/orders` (`app/api/orders/route.js` → `lib/checkout.js`): order JSON
  whose `items[i]` holds the print settings for the i-th model and its upload
  id, or its `link` for a linked model. The server validates everything,
  re-checks every link, reads every upload back and re-parses it, recomputes
  each price from the catalog, copies each upload to `models/<file id>` and
  writes the order, one item per model and the first status event in one
  transaction. If anything fails, the copies are deleted and the uploads kept
  for the retry; a missing upload answers 410 and the page uploads again. After
  the order, the uploads are deleted; the bucket's lifecycle rule
  (`npm run s3:setup`) deletes any left behind. Linked items keep their link in
  `order_items.source_url` and leave grams, price and measurements null.
- Print again (`lib/reorder.js`): `getReorder` gives the order page a past
  print order's items (file id or link, settings, and the option names then).
  `items[i]` may then be `{ file }`, a stored model id: checkout only accepts
  one from the signed-in customer's own orders (`orderedModels`), prices it
  from the measurements stored with that order and points the new item at the
  same `files` row, so a model file can belong to several orders.
  `/api/models/[id]` streams such a file to its owner for the preview (the
  bucket's CORS rule allows uploads only).
- `lib/storage.js`: `createUpload` / `readUpload` / `keepUpload` for the flow
  above, `openFile` / `deleteFile` for stored models. Each file's name, size
  and SHA-256 live in `files`, its bytes in S3. The bucket stays private:
  `/api/admin/files/[id]` streams files to admins. `lib/s3.js` is the S3
  client, shared with the seed, `s3:setup` and `files:to-s3` scripts.
- Project requests (Design & CAD, Prototyping, Engineering Samples) are orders
  with `kind = 'project'`: `POST /api/projects` (`lib/projects.js`) stores the
  brief, the `details` JSON and the contact, with no items, zero totals and
  empty address lines (delivery is settled on the call). The shop sets
  `quotedTotal` with `setQuote` (`lib/orders.js`), which also adds a
  customer-facing timeline note. Status words for either kind come from
  `statusLabel(status, kind)` in `lib/status.js`.
- Reference files work for both kinds: `POST /api/uploads` with
  `purpose: 'attachment'` signs the uploads (types in
  `lib/attachment-types.js`), then `lib/attachments.js` reads each one back,
  checks the leading bytes of images and PDFs, copies it to `models/<file id>`
  and records it in `order_attachments`. Customers and admins see them through
  15-minute signed S3 links (`signAttachments` in `lib/storage.js`), created
  only after the viewer is authorized.
- The shop adds its own files to an order from the admin order page (Shop
  Files): the same upload and checks, then `addShopFiles` in
  `lib/attachments.js` records them with `added_by = 'shop'`. They stay
  internal until an admin shares one (`shared_with_customer`);
  `toCustomerView` leaves out every file that isn't shared, so the account
  page, guest tracking and emails only see what was shared.
- Profile pictures: `/account/profile` crops the photo to a 288 px square in
  the browser and sends it to a server action. `lib/avatars.js` checks the
  bytes (`lib/image-info.js`: JPEG, PNG or WebP, at most 1024 px), stores it
  at `avatars/<id>` in the same private bucket and sets `user.image` to
  `/api/avatars/<id>`, which streams it with a one-year cache (a new picture
  gets a new id). Better Auth's own sign-up and `updateUser` may not set
  `user.image` (`databaseHooks` in `lib/auth.js`), so it never points
  anywhere else.
- `lib/session.js`: `getSession`, `requireUser`, `requireAdmin` (pages) and
  `assertAdmin` (server actions). Admin route handlers check the role
  themselves (`/api/admin/files/[id]` downloads STLs).
- `app/admin/`: dashboard with its own layout and `admin.css`. It has a light
  and a dark theme, chosen in the account menu at the foot of the sidebar
  (`docs/admin-design.md`, "Themes"). Customer pages
  (`/account`, `/orders/track`, `/signin`, `/signup`) use the storefront shell in
  `app/Interior.js` and `app/interior.css`.

### Navigation and assets

`app/NavLink.js` prefetches on hover, focus or touch. Pass `prefetch` for
frequent destinations that should load as soon as their link is visible.
Keep this selective on lists, since each full prefetch runs the page's data
queries. The browser can reuse prefetched pages for 30 seconds. Checkout
always reads current prices from the database.

Next gives imported studio assets and the compressed sample versioned URLs.
When changing the original files, update the corresponding copies too.

- Encode `public/studio.jpg` and `public/portrait.jpg` as full-size AVIF
  images in `app/studio/` (Sharp quality 48). These show the reduced-motion
  still. Capture the matching `studio-start.avif` and `portrait-start.avif`
  at time zero of the time-lapse. Hide the navigation, controls and CSS
  vignette for both captures. The stills are the page at 1680 × 1050 and
  683 × 1477 CSS pixels at device pixel ratio 1 with reduced motion on. For
  time zero, leave motion on and make `performance.now()` and every
  `requestAnimationFrame` timestamp return 0 before the page loads, so the
  clock never advances. Redo all four when the logo changes: the sign on the
  wall is `public/brand/onlyprints.svg`.
- If you move equipment on the desk, update `app/studio/bench-ao.avif`.
  This grayscale ambient occlusion map covers the 2640 × 884 mm worktop
  from above, with the wall at the top. The current bake uses a 440 mm
  occlusion radius and a 1320 × 442 px orthographic render in Blender.
- Regenerate the sample with
  `gzip -n -9 -c public/twist-vase.stl > app/order/twist-vase.stl.gz`.
  The original STL is the fallback for browsers without gzip decompression.
