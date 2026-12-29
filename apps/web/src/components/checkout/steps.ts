/** The checkout's steps in order: how it travels decides whether an address is needed. */
export const CHECKOUT_STEPS = [
  "shipping",
  "contact",
  "payment",
  "summary",
] as const;
export type CheckoutStep = (typeof CHECKOUT_STEPS)[number];
