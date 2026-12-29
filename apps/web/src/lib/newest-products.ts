import type { Product } from "@/services";

/** One row of them. */
const NEWEST = 4;

/** The newest pieces still on sale; the API lists the products newest first. */
export function newestOnSale(products: Product[]): Product[] {
  return products.filter((product) => product.stockCount > 0).slice(0, NEWEST);
}
