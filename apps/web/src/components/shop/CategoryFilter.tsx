"use client";

import { useTranslations } from "next-intl";
import type { CategorySummary, Product } from "@/services";
import { categoriesOf, categoryName } from "@/lib/category";

/** A category's slug, or every product. */
export type CategoryChoice = string;
export const ALL_CATEGORIES = "all";

const countIn = (category: CategorySummary, products: Product[]) =>
  products.filter((product) => product.category?.slug === category.slug).length;

/**
 * The category pills, each with how many pieces it holds; swiped sideways on a phone. Without
 * `onSelect` (the server render) they show but do nothing yet.
 */
export default function CategoryFilter({
  products,
  active,
  locale,
  onSelect,
}: {
  products: Product[];
  active: CategoryChoice;
  locale: string;
  onSelect?: (category: CategoryChoice) => void;
}) {
  const t = useTranslations("shop.filters");
  const choices = [
    { slug: ALL_CATEGORIES, label: t("all"), count: products.length },
    ...categoriesOf(products).map((category) => ({
      slug: category.slug,
      label: categoryName(category, locale),
      count: countIn(category, products),
    })),
  ];

  return (
    <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
      {choices.map(({ slug, label, count }) => (
        <button
          key={slug}
          type="button"
          onClick={() => onSelect?.(slug)}
          aria-pressed={active === slug}
          className={`min-h-11 shrink-0 rounded-full border px-4 text-sm tabular-nums transition-colors ${
            active === slug
              ? "border-moss bg-moss text-[#fafaf8]"
              : "hover:border-moss hover:text-moss-deep border-[#d6cbb8] bg-[#fafaf8] text-stone-800"
          }`}
        >
          {label} · {count}
        </button>
      ))}
    </div>
  );
}
