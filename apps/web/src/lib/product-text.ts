import { bindOneLetterWords } from "@klotilda/domain";
import type { Product } from "@/services";

/** The fields a product words in Czech and, where the admin wrote it, in English. */
type ProductTextField = "name" | "description" | "details" | "care";

/**
 * A product's text in the page's language, Czech where the English one is missing; empty without
 * either. Czech one-letter words stay on the line of the next one.
 */
export function productText(
  product: Product,
  field: ProductTextField,
  locale: string,
): string {
  const english = locale === "en" ? product[`${field}_en`]?.trim() : "";
  return english || bindOneLetterWords(product[`${field}_cs`]?.trim() ?? "");
}
