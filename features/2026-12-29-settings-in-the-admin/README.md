# The shop's settings in the admin

**Ticket:** none yet
**Status:** shipped (2026-12-29)

The owner asked what is still written in the code or in the servers' variables and should be
editable, and then for all of it in one pull request: the bank account, where notices go, the home
page's photos, the shop's on/off switch, the payment term in the terms, and the sentences the
earlier steps left fixed ([site texts](../2026-11-01-site-texts/README.md),
[checkout and e-mail settings](../2026-11-01-checkout-and-email-settings/README.md)).

## Design

```mermaid
flowchart LR
  subgraph Admin
    shop[E-shop]
    payments[Platby]
    emails[E-maily]
    texts[Texty webu]
    legal[Právní texty]
  end
  shop -->|PATCH| state[ShopState]
  shop -->|PATCH| settings[OrderSettings]
  payments -->|PATCH| settings
  payments -->|PUT with the password| account[BankAccount]
  emails -->|PATCH| phrases[EmailPhrase]
  texts -->|PATCH| siteTexts[SiteText]
  texts -->|upload| images[File rows: SiteImage]
  legal -->|publish| versions[LegalDocumentVersion.paymentDueDays]
  settings -->|copied at publishing| versions
  account --> checkout[Checkout and e-mails]
  phrases --> checkout
  state --> checkout
  state --> web[Website]
  siteTexts --> web
  images --> web
```

- **Shop state (`ShopState`, one row):** `open`; `paused` (the shop shows, nothing can be ordered,
  a message of the admin's says why: a holiday); `hidden` (no shop on the website). It replaces the
  build-time `NEXT_PUBLIC_SHOP_ENABLED`. The migration and a missing row both say `hidden`: a
  deploy never opens a shop. The checkout refuses with `SHOP_CLOSED` (423) unless it is `open`, whatever the page
  a visitor still has open says. A paused shop keeps its legal pages and the review form; a hidden
  one sends their visitors to the home page, as the variable did.
- **Bank account (`BankAccount`, one row or none):** no CRUD routes. `GET` answers the account in
  use, `PUT` takes a Czech account number or an IBAN, an optional BIC and **the admin's password**
  (a borrowed session alone changes neither the account nor the QR code), rate-limited. The
  number's own check digits are verified; a Czech bank code has none, so the dialog shows the
  account as it was understood. A change is announced to every admin account,
  the notices' address and `ADMIN_EMAIL`, in an e-mail that can't be reworded or turned off. While
  there is no row, the `BANK_ACCOUNT_*` variables count: nothing changes until the admin sets one.
- **`OrderSettings`** gains `notificationEmail` (empty: `ADMIN_EMAIL`) and `reviewLinkDays`.
- **Home page photos:** `File` rows with `refType` `SiteImage` and a fixed `refId`
  (`SITE_IMAGE_KEYS`), no table of their own. The newest one shows; without one, the file in
  `apps/web/public/images`.
- **Payment term in the terms:** the placeholder `{{paymentDueDays}}`. A version that uses it keeps
  the number it was published with, so what customers agreed to never changes under them, and the orders
  placed under it get that many days. The admin warns while the setting and the terms in force
  differ; terms with a number of their own are assumed to promise the first ones' 7 days. Both
  languages use the placeholder or neither does.
- **Sentences in the e-mails (`EmailPhrase`):** one row per sentence the API adds around the
  admin's text, edited under the e-mail it belongs to, with the preview showing an order that uses
  it. Facts (account, symbol, dates) and the right of withdrawal stay generated.
- **Site texts:** the site's title, the footer's tagline, the shop's description and the line shown
  while the shop is hidden. The footer's year follows the calendar.

**What stays in the code:** keys and passwords (servers' variables), rate limits, the steps of an
order, the 14 days to withdraw (the law's), button labels and error messages.

**Order of deploys:** a website deployed before its API sees no shop state (a 404) and hides the
shop; the home page then shows its own photos.
