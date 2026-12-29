# The website's and the shop's new look

**Ticket:** none yet
**Status:** shipped (2026-12-29)

The owner asked for proposals to improve the design of the public website and the shop, approved all
of them and asked for the implementation. The admin's own look was out of scope; it changes only
where the website needs new content from it.

## What was wrong

- **Home page:** a screen-high pinned hero said only the name; the work and the shop came far below,
  and the gallery's cards looked like products for sale.
- **Shop:** names cut on phones, no answer after adding to the cart, a product page without
  dimensions, care or delivery, and the button pushed down by an empty gap.
- **Checkout:** the total only on the last step, and an address asked for even from customers who
  pick the order up.
- **Everywhere:** grey labels of 9 to 11 px below the contrast minimum, a system serif spaced out
  wide, one-letter prepositions left at line ends.

## Design

```mermaid
flowchart LR
  home[Home: hero, newest pieces, about, mosaic] --> list[Shop list]
  list --> product[Product page]
  list -->|add| notice[Added to cart]
  product -->|add| notice
  notice --> shipping
  subgraph checkout [Checkout, the order in view throughout]
    shipping[Shipping] --> contact[Contact, address for a delivery only]
    contact --> payment[Payment] --> summary[Summary]
  end
  summary -->|POST /api/checkout| api[API: refuses a delivery without an address]
```

The boundary the diagram crosses is the checkout request: the website leaves the address out for a
pickup, and the API, which alone knows the method's kind for certain, decides whether one is needed.

- **Data:** products get `details_*` and `care_*`; an order's `street`, `city` and `zip` become
  optional columns, checked by `deliveryAddressFields` once the shipping method is known. A pickup
  stores no address even if one is sent, since nothing uses it.
- **Texts and photos:** the headline and a third paragraph about the artist are site texts; two
  photos from the workshop join the site's photos and show only once uploaded.
- **"Last piece" rather than "the only piece":** the stock can't tell a one-off from the last of
  several prints, so the label says what is certain.
- **Delivery on the product page** comes from the methods the admin manages, so nothing about
  carriers or prices is written into the website; a change of a method revalidates it.

## Left out

- A contact form for commissions: the contact line's text can be changed in the admin already.
- "We ship within X days": a promise only the owner can make.
- The content itself: the artist's longer story, workshop photos, dimensions and care of each piece
  are the owner's to fill in through the admin.
