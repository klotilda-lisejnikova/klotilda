# CLAUDE.md

Guidance for Claude Code when working in this repository — and the project's rulebook for humans
and agents alike. The working rules, git, plans and self-review gates below are adopted from the
author's open-procurement workspace (`open-procurement-claude`), adapted to a single GitHub monorepo
with no ticket tracker. `AGENTS.md` only points here, for coding tools other than Claude.

**Cross-cutting conventions** — comments state current intent, English for everything written down,
credentials are used and never displayed, ISO dates, docs ship with the change:

@conventions.md

Architectural patterns are in [design-patterns.md](design-patterns.md), the stack guides in
[style/](style/) (`typescript-backend.md`, `vue-projects.md`, `git-commits.md`). Where this file and
those documents disagree, this file wins.

## What this is

**Klotilda** — the website and e-shop of an artist (klotilda.cz): ceramics, embroidery and linocuts,
originals sold one piece at a time, paid by bank transfer (QR Platba) or in cash at pickup.
Rebuilt as one monorepo on the new Eleansphere core in 2026-09; the four earlier repositories are
archived in `projekty/_archiv/klotilda-legacy/`.

| Package                                | What it holds                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain` (`@klotilda/domain`) | Entity definitions, DTO types, constants and the typed API clients. Shared by all three apps; ships TypeScript source, no build step. No Node or DOM APIs (enforced by ESLint). |
| `apps/api` (`@klotilda/api`)           | The REST API: `createCore` from `@eleansphere/be-core`, the checkout, e-mails, file authorization, migrations.                                                                  |
| `apps/web` (`@klotilda/web`)           | The public website and shop, Next.js 15 (App Router, next-intl cs/en). Keeps its own ESLint and Prettier setup.                                                                 |
| `apps/admin` (`@klotilda/admin`)       | The admin, Vue 3 + Vite + Nuxt UI: orders, products, the gallery. Czech only.                                                                                                   |

The shared foundation lives in [`Eleansphere/core`](https://github.com/Eleansphere/core):
`@eleansphere/schema`, `@eleansphere/be-core` and `@eleansphere/entity-core`.

## The one rule that shapes everything

An entity is declared **once**, in `packages/domain/src/entities/<name>/` (`fields.ts` +
`index.ts` with `defineEntity`). From it come the table, the validated CRUD routes and their
access, the DTO types, the typed clients and the admin's form schema (`formSchema` in
`apps/admin/src/app/validation.ts`, the server's own rules with Czech messages). Changing the data
model means changing `fields.ts` — plus a migration (below).

Model names (`Product`, `Category`, `GalleryItem`, `Order`, `AdminUser`, `ShippingMethod`,
`PaymentMethod`, `OrderSettings`, `EmailTemplate`, `EmailPhrase`, `Seller`, `SiteText`,
`LegalDocumentVersion`, `Review`, `ShopState`, `BankAccount`) are
the production table names (`Products`, …) — never rename them.

## Backend

`apps/api/src/app-config.ts` is the whole backend, declared; `src/env.ts` reads the environment.

- Categories: auto CRUD, anyone reads, the admin writes; the slug is stored normalized (`toSlug`).
  Products and gallery pictures point at one (`categoryId`, a foreign key: a category in use can't
  be deleted) and come back with it attached as `category` (`src/catalogue/categories.ts`). The
  shop shows only categories that hold something on offer.
- Products and the gallery: auto CRUD. Anyone reads the **active** rows; the signed-in admin reads
  all and writes (`activeUnlessSignedIn`). Each row carries `images` (`File` rows, `role: 'image'`,
  `refType` `Product` / `GalleryItem`); deleting a row deletes its photos. A product's `details_*`
  (dimensions and material) and `care_*` are optional sections of its page.
- Orders: the admin lists, reads, PATCHes and deletes them; only `paymentStatus` and `orderStatus`
  are writable (everything else is `readOnly`). **An order is only ever created by
  `POST /api/checkout`** (`src/checkout/`), public and rate-limited: it takes the customer's
  details and `{ productId, quantity }` lines, charges the products' **own prices**, the
  price of the chosen **active** shipping method and the fee of the chosen **active** payment
  method that fits it (400 otherwise), and takes the stock down inside one transaction with the
  product, shipping and payment method rows locked, so the last piece sells once. The address is
  needed whole for a `delivery` method only (`src/checkout/delivery-address.ts`); an order picked up
  stores none, and the e-mails and the admin leave it out.
  Whatever locks several products (the checkout, a cancellation's restock) takes them in id order
  through `lockProducts` (`src/catalogue/lock-products.ts`), so the two can't deadlock.
  It answers a random variable symbol and, for a bank transfer, the bank account and a QR Platba
  code, and e-mails the customer and, unless its e-mail is turned off, the artist
  (`resolveArtistEmail`: the address in the order settings, else `ADMIN_EMAIL`; a failed e-mail is
  only logged). It answers `SHOP_CLOSED` (423) unless the shop is open.
  Because anyone can have it e-mail any address, the e-mails repeat the customer's name and
  address defused (`src/emails/quoted-text.ts`: one line, a space after every dot, so nothing
  turns into a link), the address must be a single bare ASCII one, and one mailbox takes only so
  many orders an hour (`src/checkout/recipient-limit.ts`).
- Shop state (`ShopState`, `/api/shop-state`, `src/shop/`): one row, anyone reads it, the signed-in
  admin PATCHes it (`signedInEditingOnly`): `mode` `open`, `paused` (the shop shows but takes no
  orders, with the admin's `message_cs` / `message_en`: a holiday) or `hidden` (no shop on the
  website). The `2026-12-29-shop-state` migration and a missing row both mean `hidden`: a deploy
  never opens a shop.
- The bank account (`BankAccount`, `/api/bank-account`, `src/bank-account/`): one row, or none while
  the `BANK_ACCOUNT_*` variables name it. No CRUD routes: `GET` answers the account in use, `PUT`
  takes a Czech number or an IBAN (`parseAccountNumber` verifies its check digits), a BIC and the
  signed-in admin's password (403 when wrong, rate-limited per admin), and e-mails every admin
  account, the artist's address and `ADMIN_EMAIL` — an e-mail nobody can reword or turn off. The
  account in use is read per order.
- Shipping methods (`ShippingMethod`, `/api/shipping-methods`): auto CRUD, rows the admin manages
  (code, names, description, price, `kind` `delivery` | `pickup`, an optional `trackingUrl` with
  `{number}`, `active`, `sortOrder`); visitors read only the active ones. The code is stored
  normalized (`toCode`, `src/http/normalize-code.ts`). An order keeps the method's code and
  snapshots `shippingName`, `shippingKind` and `shippingPrice`, so editing or deleting a method
  changes no placed order's price or name; the workflow decides ship vs ready-for-pickup by
  `shippingKind`. The tracking link comes from the method as it is when the order is shipped (stored
  on the order as `trackingUrl`): an order not yet shipped follows an edit of the method's template,
  and gets no link once its method is deleted. The first three methods come from the
  `2026-11-01-shipping-methods` migration.
- Payment methods (`PaymentMethod`, `/api/payment-methods`): the same kind of rows (code, names,
  description, `fee`, `active`, `sortOrder`) with a `kind` the code acts on: `bank_transfer`
  (variable symbol, QR code, ships once paid) or `cash` (only with a `pickup` shipping method,
  `paymentFitsShipping`; made ready before it is paid, paid as it is handed over). An order keeps
  the code and snapshots `paymentName`, `paymentKind` and `paymentFee`; the admin's "awaiting
  payment" leaves cash orders out (they have their own tab). The first two methods (`prevod`,
  `hotove`) come from the `2026-11-01-payment-methods` migration, which marks every older order
  as a bank transfer.
- Unpaid orders (`src/orders/release-unpaid-orders.ts`, checked at start and hourly, started by
  `index.ts` only): a bank transfer (`AWAITING_TRANSFER`) past its `paymentDueAt` gets the artist a
  `payment-overdue` e-mail (a failed one is tried again), and `cancelNoticeDays` after that notice
  the order is cancelled like the `cancel` action: pieces back in stock, the customer e-mailed, the
  website revalidated. The rules are in the domain (`entities/order/unpaid.ts`). Orders without a due
  date (cash, or from before the history was written) are never cancelled this way.
- Order settings (`OrderSettings`, `/api/order-settings`): one row (`paymentDueDays`,
  `cancelNoticeDays`, `reviewLinkDays`, `notificationEmail`), signed-in admin only, edited only
  (`signedInEditingOnly`), seeded by the `2026-12-29-notices-and-review-links` migration. The
  checkout turns `paymentDueDays` into the order's `paymentDueAt`, so a change touches no placed
  order; `extend-payment` counts it again from now, never to an earlier day. The published terms
  name the same number: changing it means publishing new terms, whose text takes it from here with
  `{{paymentDueDays}}`; an order placed under such a version gets the days that version states.
- Order actions: `POST /api/orders/:id/actions/:action` (`src/orders/`), signed-in admin only. The
  steps and when each is allowed are in the domain (`availableActions`, `applyAction` in
  `entities/order/workflow.ts`): mark-paid, ship (parcel number), ready-for-pickup, mark-delivered,
  extend-payment (a new due date, no e-mail), cancel (puts the pieces back in
  stock unless `restock: false`), mark-refunded. Each is written to the order's `history` (JSON) and
  e-mails the customer unless `notify: false` or the e-mail is turned off (`skipped` in the
  history); PATCHing the statuses stays for corrections and does neither. `mark-delivered`'s e-mail
  invites the customer to review the order (below). E-mails are
  blocks rendered as HTML in the site's colours and as plain text (`src/emails/email-layout.ts`);
  `SITE_URL` is linked in them.
- E-mail texts (`EmailTemplate`, `/api/email-templates`, signed-in admin only): one row per
  automatic e-mail (`EMAIL_TEMPLATE_KEYS`: the order confirmation, the artist's notices — a new
  order, a new review, an overdue payment — and one per action that e-mails), seeded by the
  `2026-11-01-email-templates` migration and the later ones that added an e-mail; the API only reads
  and PATCHes them (`signedInEditingOnly`), never creates or deletes one. A row words the `subject`,
  `heading` and `body` (blank line = paragraph) with `{{…}}` placeholders (`EMAIL_TEMPLATES[key]`
  lists the ones each knows; an unknown one stays as written) and `enabled`; the order
  confirmation (`required`) is sent even when disabled. Everything made from the order (items,
  payment details, tracking, address, legal links) stays generated around that text
  (`src/emails/order-emails.ts`). A missing row falls back to the domain's default.
  `POST /api/email-templates/all/preview` renders a text for a sample order.
- The sentences around those texts (`EmailPhrase`, `/api/email-phrases`, signed-in admin only): one
  row per `EMAIL_PHRASE_KEYS`, each named after its e-mail and when it is said
  (`mark-paid.pickup`), seeded by `2026-12-29-email-phrases`; read and PATCHed only, with the
  placeholders of their e-mail. The preview takes unsaved ones (`phrases`) and picks a sample
  order that says the one being edited (`shownPhrase`).
- The seller (`Seller`, `/api/seller`): one row (name, IČO, address, e-mail, phone, registration,
  `complete`), anyone reads it, the signed-in admin PATCHes it (`signedInEditingOnly`); seeded
  with placeholders by the `2026-11-01-seller` migration. The e-mails' footer names it
  (`resolveSellerLine`, the domain's `SELLER` when the row is missing), and so does the website's;
  a legal version published while `complete` was off says it is a draft.
- The website's texts (`SiteText`, `/api/site-texts`): one row per `SITE_TEXT_KEYS`, each the path
  of the web's next-intl message it replaces (the home page's wording, the contact e-mail and
  Instagram, the site's title and description, the shop's description, the footer's tagline), Czech
  and optional English text (empty: the Czech one shows). Anyone reads them, the signed-in admin
  PATCHes them (`signedInEditingOnly`); seeded from the translation files by the
  `2026-11-01-site-texts`, `2026-12-29-more-site-texts` and `2026-12-29-home-texts` migrations. The
  contact e-mail is the address visitors write to, kept apart from the seller's, which the legal
  texts name.
- Legal texts (`LegalDocumentVersion`, `/api/legal-documents`, `src/legal/`): versions of the terms,
  the privacy policy and the withdrawal form (`LEGAL_DOCUMENTS`), Czech and optional English text
  in the legal Markdown subset with `LEGAL_PLACEHOLDERS`. Auto CRUD only lists them, signed in; a
  draft is started, saved, deleted and published through `…/:document/draft` (each under the
  document's advisory lock, one draft per document), and publishing — sent with the texts the
  admin saw (409 when the draft holds others), refused while
  `legalDraftProblems` finds an unknown placeholder or a missing anchor other pages link to —
  freezes it as the current version, named by Prague's date (`pragueDate`, `-2` for a second one
  that day, never before an earlier one) with a snapshot of the seller's details and,
  when a text names `{{paymentDueDays}}`, of the days to pay. Anyone reads
  `…/:document/current`, `…/versions` and `…/versions/:version`. The
  `2026-11-01-legal-documents` migration published version `2026-11-02` of each with the texts
  the website had. The checkout stores the current terms version on the order and answers 412
  (`TERMS_CHANGED`) when the shop sent another (`termsVersion`); the confirmation names its date.
- Reviews (`Review`, `src/reviews/`): one per order, written only through a link the
  `mark-delivered` e-mail carries (or `POST /api/orders/:id/review-request`, the admin sending it
  again): `/shop/recenze/napsat?token=`, the order id and an expiry (`reviewLinkDays` of the order
  settings) signed with a key derived from `JWT_SECRET` (`review-link.ts`), nothing stored. Public
  and rate-limited: `GET /api/reviews/all/invitation?token=` (the order's pieces, a suggested name)
  and `POST` there (stars, text, name, `locale`, `consent: true`; 404 for a forged or expired link,
  409 for an order not delivered or already reviewed), with the order row locked. A review starts
  `pending` and the artist gets `new-review`. The admin's CRUD (`signedInExceptCreating`) lists,
  PATCHes `status` (`published` / `hidden`), `hiddenReason` and `reply` — the customer's words are
  `readOnly` — and deletes; an order with a review can't be deleted (409). The website shows only
  `GET /api/reviews/all/public` (published, newest first, `averageRating`, `?productId=`), which
  answers nothing that leads to the order or the customer. Plan:
  `features/2026-11-01-customer-reviews/`.
- Files: any signed-in admin uploads (only product / gallery images, and the home page's photos:
  `refType` `SiteImage`, `refId` one of `SITE_IMAGE_KEYS`, no table of their own) and
  deletes any photo; photos are public, listing them takes a sign-in, so the website reads the
  home page's through `GET /api/site-images`. An anonymous upload is refused before its body is
  read (`storage.writeMiddleware`).
- Ordering (`src/catalogue/reorder-plugin.ts`, signed-in admin): `PUT /api/products/:id/images/order`
  (a product's photos, `File.sortOrder`; the first is the main one) and
  `PUT /api/gallery/rows/:row/order` (one gallery row), `PUT /api/categories/all/order` (every
  category), `PUT /api/shipping-methods/all/order` and `PUT /api/payment-methods/all/order`
  (every shipping or payment method). Each takes `{ ids }`, every row of the list once (else 409),
  and saves the order in one transaction.
- Auth: be-core's login with rotating refresh tokens, limited per client and, for failed
  sign-ins, per account. A sign-in ends after 14 days unused and 90 days after the login at the
  latest (`src/auth/session-cap.ts`). Accounts come from `seed:admin` (`SEED_ADMIN_EMAIL`,
  `SEED_ADMIN_PASSWORD`, at least 12 characters), which hashes with the cost the login expects
  (`PASSWORD_HASH_ROUNDS`). There is no registration.
- E-mail: Resend's HTTP API when `RESEND_API_KEY` is set — Railway blocks outbound SMTP below the
  Pro plan — else SMTP (Mailpit locally); with neither, e-mails are only logged. The klotilda.cz
  mailbox itself is at Zoner (`postmaster@`, alias `info@`). Production refuses to start without
  an e-mail transport, R2, `ADMIN_EMAIL`, `CORS_ORIGINS` and `TRUST_PROXY` (the proxies in front
  of the API, Railway: `1` — the rate limits count by the client's address), or with a
  `JWT_SECRET` shorter than 32 characters.
- Every answer carries `SECURITY_HEADERS` (`src/http/security-headers.ts`): nothing the API serves
  runs scripts or is framed.
  A query parameter that parses to an empty object (`stockCount[__proto__]=1`) is refused with a
  400 before any route (`src/http/query-guard.ts`).
- Schema: `syncMode: 'migrate'`. `2026-09-27-baseline` is the DDL `sync()` generated, frozen,
  `IF NOT EXISTS` throughout — on production (built by the older be-core's `sync()`) it only adds
  the `Files` indexes and `RefreshTokens`. A model change needs a new migration:
  `migrations.integration.test.ts` compares a migrated schema with a `sync()`ed one and also
  upgrades a copy of the old production layout.

## Website

`apps/web/src/services/index.ts` wraps the domain clients: `listProducts`, `getProduct`,
`listGallery`, `listShippingMethods`, `listPaymentMethods`, `getSeller`, `getShopState`,
`listSiteImages`, `getLegalVersion`, `listLegalVersions`, `listSiteTexts`, `checkout`,
`listPublicReviews`, `getReviewInvitation`, `submitReview`. Every page's messages are the
translation files with the admin's `SiteText` rows laid over them (`src/i18n/request.ts`, the
domain's `withSiteTexts`, which keeps the typed text literal for ICU), read through `unstable_cache`
(`lib/site-texts.ts`, tag `site-texts`, hourly), so every page render depends on the API like the
gallery does: a failed read keeps the last good page. The checkout reads the shipping and payment
methods live and offers only the payment methods that fit the chosen shipping; the terms name no
prices of either (the checkout shows them, the order states the ones agreed). The shop's list names
the shipping methods and a product page both kinds with their prices, from the cached page
(`lib/offered-methods.ts`: none while the API has no such route). Photos go through
`mediaUrl()` (relative `/api/files/:id` without a bucket). Reviews belong to the shop, not the
site's menu: the shop page ends, above the footer, with the average, the newest three and a link to
`/shop/recenze`, which lists the published ones, and a product page shows the ones naming that piece
(`lib/reviews.ts`: none while the API has no reviews route); `/shop/recenze/napsat?token=`
(`noindex`, rendered per request) is the form behind the e-mail's link, calling the API from the
visitor's browser so the rate limit counts each customer on their own; the language switch keeps its
token, and the analytics leave it out (`components/ui/SiteAnalytics.tsx`). The shop's state
(`lib/shop-state.ts`, cached under the tag `shop-state` like the texts) comes from the admin;
without an API or its route the shop is hidden. `requireShop` sends the visitors of the shop, the
checkout and the legal pages home while it is hidden; `ShopStatusProvider` hands the state to the
client components, which offer no buying while it is paused (`PausedNotice` says why). The checkout
itself decides (`SHOP_CLOSED`). The home page's large photo and the one beside "O mně" are the
admin's (`listSiteImages`), else the files in `public/images`; the two from the workshop show only
once uploaded. The image optimizer takes only the API's host and
`NEXT_PUBLIC_MEDIA_URL` (the bucket's public URL, the API's `R2_PUBLIC_BASE_URL`), which a Vercel
production build requires. `next.config.ts` sets the security headers of every page.

The look: headings and names in Cormorant Garamond (`font-serif`), the rest in Geist, moss for what
can be clicked, sections alternating flat white and paper. No text is lighter than `stone-600` on
those backgrounds or smaller than `text-xs`. Czech pages keep one-letter prepositions with the next
word (the domain's `bindOneLetterWords`, over every message in `src/i18n/request.ts` and over
product texts in `lib/product-text.ts`). The home page: hero with the headline and the ways into the
shop and the gallery, the four newest pieces on sale (`LatestSection`; `CtaSection` while the shop
is hidden or has none), "O mně", the gallery as a mosaic (`.mosaic` in `globals.css`; row 1, then
row 2), contact. The shop's list puts sold-out pieces last; a product page has the button right
under the price, then the description, the sections (`ProductSections`) and other pieces on sale.
Whatever adds to the cart sets the store's `lastAdded`, which `AddedToCart` announces with the way
to the checkout.

The checkout (`components/checkout/`, steps in `steps.ts`) asks for the shipping first, so the
contact step asks for an address only for a delivery; the order with its total stands beside the
steps (`OrderOverview`, a line that opens on a phone) until the summary, which lists it itself.

Legal pages — `/obchodni-podminky` (terms, complaints under `#reklamace`), `/ochrana-osobnich-udaju`,
`/odstoupeni-od-smlouvy` (the model withdrawal form, printable) — same path in both languages,
gated with the shop (`requireShop` in `LegalPage`); the footer links them and names the seller (the
`Seller` row, read by `getSeller`). Each page shows the API's version in force
(`components/legal/LegalPage`, `lib/legal.ts`: the domain's `parseLegalText`, rendered by
`components/legal/LegalDocument`, `{{…}}` filled from what the version was published with) and links
the earlier ones; each version has its own page, `/obchodni-podminky/<version>`, built on its
first visit. A version published before the seller's details were marked complete says it is a
draft. The
checkout requires the terms box (`termsAccepted: true`, else 400), links the exact version in force
and sends it as `termsVersion`; a 412 (`TERMS_CHANGED`) unticks the box and links the new one.
Each order stores the version and `termsAcceptedAt`, and the confirmation links that version's
page. Changing what customers agree to means publishing a new version.

## Admin

`src/app/api.ts` (session + services), `src/app/session.ts`, `src/pages/*`. Photos are scaled down
to WebP (2048 px) in the browser before upload (`resize-image.ts`); product photos, gallery pictures
within a row, categories and the shipping and payment methods are reordered by dragging or with
arrow buttons (`app/reorder.ts`; `useListReorder` saves a whole list optimistically). The product
and gallery forms keep a save bar in view, send only the fields that changed, and ask before unsaved
changes are dropped (`app/unsaved-changes.ts`: leaving the page, signing out, closing the tab). The
products list is a table or cards (remembered per browser) with an "in the shop" switch on every
product. The overview counts through the API and charts the paid revenue of the last 12 months by
the month of the order (`app/revenue.ts`). Every `UFormField` keeps a line free for its message
(`vite.config.ts`: padding while none shows, the help or error text when one does), so a one-line
message that appears or goes never moves a button from under the pointer; a longer one wraps rather
than being cut. Pages use the panel's full width (only an intro paragraph stays narrow). A form
with photos sits in two columns with its save bar last, below the photos on a phone; an e-mail or
legal text's preview stays beside its form on a wide screen, scrolling on its own.
The sidebar's "Nastavení" group holds the shop's settings (E-shop, Doprava, Platby, E-maily,
Prodávající, Texty webu, Právní texty: whether the shop is open, where notices go and how long a
review link works, the shipping and payment methods, the bank account and how long unpaid
orders wait (under Platby), the e-mail texts and sentences with a live preview in a sandboxed
`iframe`, the seller's details, the website's texts in Czech and English side by side with the home
page's photos, and per legal document its published versions and one draft, edited beside a preview
the domain's parser renders with today's seller, published after a confirmation); it is not on the
phone's bottom bar, only in the slide-over. The bottom bar holds Přehled, Objednávky, Produkty,
Recenze (with the pending count) and "Více", which opens the slide-over with the rest (Kategorie,
Galerie, the settings). "Recenze" (`pages/ReviewsPage.vue`, `app/reviews.ts`) lists the reviews by
status (Ke schválení, Zveřejněné, Skryté) as cards to publish, hide with a reason, answer or delete;
the sidebar and the overview count the pending ones, and a delivered order's detail shows its review
or "Požádat o recenzi" (`components/OrderReviewCard.vue`). `vercel.json` sends a
Content-Security-Policy that allows only the admin's own scripts (hence `public/color-scheme.js`
instead of an inline script) and API calls only to `*.up.railway.app`. The admin installs as an app
(PWA): `public/manifest.webmanifest`, the icons drawn by `scripts/generate-icons.mjs` from
`icon.svg`, and a small hand-written service worker `public/sw.js` (pages from the network with the
last page shell as the offline fallback, hashed `/assets/*` kept, the API never touched).
`app/install-prompt.ts` registers it in builds and keeps Chrome's `beforeinstallprompt`; the
overview offers installing (`InstallAppAlert`, on an iPhone the Share menu steps) and the account
menu keeps offering it.

## Commands

```bash
docker compose up -d      # Postgres :5435, Mailpit :8026 (SMTP :1026)
pnpm dev                  # API :3001, web :3002, admin :5175
pnpm lint / typecheck / test / build
pnpm --filter @klotilda/api seed:admin               # create an admin / new password (asks for it)
pnpm --filter @klotilda/api seed:admin -- --list     # or --remove <e-mail>; only the admin table, no migrations
pnpm --filter @klotilda/api seed:reviews            # made-up reviews on made-up delivered orders (test DB); -- --remove
pnpm release patch|minor|major   # bump the version, commit, tag vX.Y.Z; then git push --follow-tags
```

One version for the whole project, in the root `package.json`. The web shows it in the footer
(`v0.1.0`; outside production with the commit, `v0.1.0 · 5d1bd33`). No public changelog.

## Deploy

Branches: `main` = production, `dev` = test.

- API: Railway project `Klotilda`, service `klotilda-api` + `Postgres`, two environments:
  - `production` — follows `main`, domain `klotilda-api-test.up.railway.app` (the name is left
    over from when this environment was called `test`), photos in the R2 bucket behind
    `pub-87a3….r2.dev`.
  - `test` — follows `dev`, domain `klotilda-api-test-b60e.up.railway.app`, its own database,
    photos in the R2 bucket `klotilda-media-test` served through the API (no public bucket URL),
    CORS only for the test sites. Admin accounts are seeded separately there.

  Both run with `NODE_ENV=production`, so each needs `TRUST_PROXY=1` and a `JWT_SECRET` of at
  least 32 characters before it takes a build that checks them, or the API won't start.

  After a change to the catalogue, the gallery, the stock, the seller, the shipping and payment
  methods, the shop's state, the site's texts and photos or a published legal text the API calls
  the web's `POST /api/revalidate` (`WEB_REVALIDATE_URL`, `WEB_REVALIDATE_SECRET` = the web's `REVALIDATE_SECRET`), so admin edits show at once; set for
  `test` / the `dev` branch, not yet for production — set it there before the shop goes live:
  without it the shop's pages regenerate only hourly. `SITE_URL` (linked from e-mails) is
  `https://test.klotilda.cz` on `test`.

  `apps/api/Dockerfile`, build context the repository root, `NODE_AUTH_TOKEN` as a build argument
  (the placeholder in `tooling/user.npmrc`; never name the token in a `RUN` line). Migrations run
  on start. In Railway a live source change applies to every environment — stage it per
  environment.

- Web: Vercel project `klotilda-frontend`, root `apps/web` — `klotilda.cz` / `www.klotilda.cz`
  from `main`, `test.klotilda.cz` from `dev`. Preview variables scoped to the `dev` branch point
  it at the test API. Each environment's shop is opened in its admin (E-shop). A production build
  needs `NEXT_PUBLIC_MEDIA_URL` (the production bucket's public URL) or it fails.
- Admin: Vercel project `klotilda-admin`, root `apps/admin` — `admin.klotilda.cz` from `main`,
  `admin.test.klotilda.cz` from `dev` (its `VITE_API_URL` for the `dev` branch is the test API).
  `VITE_API_URL` may end in `/api` (the old admin's setting); `src/app/api.ts` drops it.

## Working rules

- **Language:** code, comments, commit messages and agent-facing documentation (this file,
  `AGENTS.md`, READMEs, plans, reviews) are in **English**, whatever language the conversation is
  in. User-facing texts stay as they are: the admin is Czech only, the website Czech and English
  (next-intl), e-mails to customers Czech. Don't translate existing Czech strings. When in doubt,
  ask whether an end user reads the text in the running application.
- **Small steps:** prefer a change that can be reviewed, merged and deployed on its own over one
  that bundles unrelated concerns. No big-bang rewrites: pick one task of a plan, finish it, stop.
- **New code follows the rules from day one;** existing code is migrated opportunistically, when
  you touch it anyway, never as an unrelated clean-up pass.
- **Don't invent conventions** that are not written here, in `conventions.md`, `design-patterns.md`,
  `style/` or a plan. If a rule seems to be missing, raise it instead of guessing.
- **Before editing,** read the task, the surrounding code and `git status --short`. Preserve other
  people's uncommitted changes: don't revert them, don't reformat them, don't include them in your
  change or commit.
- **Make the smallest coherent change;** fix nearby debt only when you are already touching it and
  it does not grow into an unrelated refactor.
- **Never hand-edit generated files:** `pnpm-lock.yaml` (run `pnpm install`), and nothing derived
  from an entity by hand where `defineEntity` already derives it (see _The one rule_).
- **pnpm, not npm or yarn;** run `pnpm install` after changing a `package.json`.
- **Credentials:** `.env` files, `~/.npmrc`, the Railway and Vercel variables and the R2 keys hold
  live secrets. Never open a `.env` file whole or print a value; grep key names only. Refer to a
  secret by its name (`NODE_AUTH_TOKEN`, `RESEND_API_KEY`, `JWT_SECRET`, …), never by its value.
- **Production is the owner's:** never change the Railway `production` environment, the `main`
  branch, the production Vercel deployments or the production database without the owner's
  explicit word in the current conversation.

## Verifying a change

With the repository's own scripts, in this order:

1. Prettier on the changed files only (`pnpm exec prettier --write <files>`; `apps/web` formats with
   its own config, `pnpm --filter @klotilda/web exec prettier --write <files>`);
2. the relevant tests — `pnpm --filter <package> test`; the API's `*.integration.test.ts` need
   Postgres (`docker compose up -d`, `TEST_DATABASE_URL`);
3. `pnpm typecheck`;
4. `pnpm lint` — check-only first; `lint:fix` deliberately, not as a reflex.

A documentation-only change needs only its formatting checked. Then apply the _Self-review gates_.
Green tests are not verification: exercise the change end to end (`pnpm dev`, or the test sites
after a push to `dev`) and say so when that is blocked.

## Git and commits

Branches: `main` = production, `dev` = test (see _Deploy_). Work lands on `dev` first and reaches
`main` only by a merge the owner asks for.

- Finished, verified work may be committed and pushed to `dev` (the test sites) without asking;
  `main` (production) only when the owner asks. Larger work goes on a branch from `dev` and a pull
  request into `dev`. Never force-push, `reset --hard` or `clean -f`; never rewrite pushed history.
- Create a branch without tracking (`git switch --no-track -c <name> origin/dev`) and always push
  with the branch named (`git push -u origin <name>`), never a bare `git push`.
- **Message:** Conventional Commits, `type(scope): subject`, scopes `api`, `web`, `admin`, `domain`
  or none (`style/git-commits.md`). There is no ticket tracker, so no ticket ID. **No AI markers:**
  no `Co-Authored-By:`, `Claude-Session:` or similar trailer, in commits or pull requests.
- **Stage explicit paths** — never `git add -A`, `git add .` or `git commit -a`.
- Releases: `pnpm release patch|minor|major` on `main`, when the owner asks.
- `@eleansphere/*` installs from GitHub Packages; pnpm reads the token only from the user-level
  `~/.npmrc` (`//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}`).

## Plans

Forward-looking designs, refactor plans and reviews live in [features/](features/README.md), per
the **`feature-plans`** skill: one directory per feature, `features/<YYYY-MM-DD>-<slug>/README.md`,
headed by `**Ticket:**` (`none yet` — there is no tracker) and `**Status:**` — `design`, `planned`,
`active`, `deferred`, `shipped` or `archived`, free text after the word. A plan never moves; its
status changes in the file. Reviews sit beside their plan as `features/<slug>/review/<YYYY-MM-DD>-<subject>.md`,
unattached ones in a root `reviews/`. `./features.sh` lists the plans and checks their links
(`new`, `rename`, `check-links`, `due-survey`; it needs Python 3 and never commits).

- "Save this for later" means a new plan, `./features.sh new <slug> --status planned`, never memory.
- A plan's status flips to `shipped (YYYY-MM-DD)` in the commit that finishes the work.

## Self-review gates

Fresh context is the point: the reviewer starts from the artifacts, not from this conversation.
**Every gate is applied without being asked.**

| Gate           | When                                                 | Who                                                                                                              |
| -------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Design closure | before presenting a design as ready to approve       | `architecture-reviewer` over the written plan                                                                    |
| Pre-commit     | tests green, before `git commit`                     | `convention-reviewer` and an adversarial reviewer in parallel (skills `convention-review`, `adversarial-review`) |
| Epic survey    | a workstream's `**Status:**` reaches `shipped`       | `architecture-reviewer` over the epic, into `features/<epic>/review/<YYYY-MM-DD>-<subject>.md`                   |
| Epic closure   | the epic's own `README.md` Status flips to `shipped` | `architecture-reviewer` over the finished epic, same output                                                      |

- Read the skill, don't improvise the prompt, and run the `adversarial-review` attack list against
  the plan before writing the code. Tell the adversarial reviewer to run code, not just read it.
- The adversarial reviewer treats the repository as read-only (no git command that changes it;
  mutable copies go to the scratchpad) and follows the credentials rule of _Working rules_.
- Triage each finding as right, wrong or already solved, fix what is confirmed, re-run the tests,
  then commit.
- Prove every new guard red, for the reason you claim (`prove-red`).
- Skip the gates only for trivial mechanical changes: typos, doc-only touch-ups, version bumps.
- The epic gates apply only to an epic (a plan with workstream files); the survey is skipped while
  `./features.sh due-survey` shows fewer than ~20 commits since the epic's last survey.

## Skills and agents

- Skills in `.claude/skills/`: `convention-review`, `adversarial-review`, `prove-red` and
  `feature-plans`.
- Agents in `.claude/agents/`: `convention-reviewer` (a diff against the declared conventions) and
  `architecture-reviewer` (a design against the architecture and the code it makes claims about).
  Both are read-only and report through `ReportFindings`.
- `.claude/settings.json` holds the shared permissions: broad read-only and build commands are
  allowed, a push asks, force-push, `reset --hard`, `clean -f`, `rm -rf` and reading `.env` files
  are denied. The rules match commands as typed — a backstop, not a sandbox. Personal rules go in
  `.claude/settings.local.json` (gitignored).

## Keeping this file current

When a change alters something this file describes, update this file in the same commit rather
than letting it drift.
