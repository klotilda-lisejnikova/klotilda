import type { Product } from "@/services";

const MAX_RELATED = 4;

/** Other pieces on sale to offer beside one: its category first, then the rest, newest first. */
export function relatedProducts(
  product: Product,
  products: Product[],
): Product[] {
  const others = products.filter(
    (other) => other.id !== product.id && other.stockCount > 0,
  );
  const sameCategory = (other: Product) =>
    product.categoryId != null && other.categoryId === product.categoryId;
  return [
    ...others.filter(sameCategory),
    ...others.filter((other) => !sameCategory(other)),
  ].slice(0, MAX_RELATED);
}
