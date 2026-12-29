import { ApiError } from "@eleansphere/entity-core";
import {
  listPaymentMethods,
  listShippingMethods,
  type PaymentMethod,
  type ShippingMethod,
} from "@/services";
import { loadStaticData } from "./static-data";

/** The rows; none while the API has no such route yet (a web deployed before its API). */
async function rowsOrNone<T>(list: () => Promise<T[]>): Promise<T[]> {
  try {
    return await list();
  } catch (err) {
    if (err instanceof ApiError && err.isNotFound) return [];
    throw err;
  }
}

/** How the shop delivers now, for a page that only tells about it; the checkout asks live. */
export function loadShippingMethods(what: string): Promise<ShippingMethod[]> {
  return loadStaticData(what, () => rowsOrNone(listShippingMethods), []);
}

/** How the shop is paid now, the same way. */
export function loadPaymentMethods(what: string): Promise<PaymentMethod[]> {
  return loadStaticData(what, () => rowsOrNone(listPaymentMethods), []);
}
