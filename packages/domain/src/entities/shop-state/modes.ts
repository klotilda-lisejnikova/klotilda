/**
 * `open`: customers order. `paused`: the shop shows but takes no orders and says why (a holiday).
 * `hidden`: the website has no shop.
 */
export const SHOP_MODES = ['open', 'paused', 'hidden'] as const;
export type ShopMode = (typeof SHOP_MODES)[number];
