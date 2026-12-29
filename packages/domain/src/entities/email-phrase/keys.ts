/**
 * The sentences the API adds to the automatic e-mails by how an order is paid and handed over, one
 * `EmailPhrase` row each. The part before the dot is the e-mail (`EMAIL_TEMPLATE_KEYS`).
 */
export const EMAIL_PHRASE_KEYS = [
  'order-received.transfer',
  'order-received.cash',
  'order-received.pickup',
  'mark-paid.delivery',
  'mark-paid.pickup',
  'ready-for-pickup.arrange',
  'cancel.overdue',
  'cancel.refund-transfer',
  'cancel.refund-cash',
  'cancel.unpaid',
  'mark-refunded.transfer',
] as const;
export type EmailPhraseKey = (typeof EMAIL_PHRASE_KEYS)[number];

export const isEmailPhraseKey = (value: unknown): value is EmailPhraseKey =>
  (EMAIL_PHRASE_KEYS as readonly unknown[]).includes(value);
