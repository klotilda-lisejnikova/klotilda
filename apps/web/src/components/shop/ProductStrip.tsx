import type { Product } from "@/services";
import ProductCard from "./ProductCard";

/** Matches the widths below: four columns beside each other, or a strip to swipe. */
const CARD_SIZES = "(min-width: 1152px) 270px, (min-width: 768px) 25vw, 44vw";

/** A few products in one row: swiped sideways on a phone, side by side on a wider screen. */
export default function ProductStrip({
  products,
  locale,
}: {
  products: Product[];
  locale: string;
}) {
  return (
    <div className="-mx-4 flex snap-x scroll-px-4 [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
      {products.map((product) => (
        <div
          key={product.id}
          className="w-[44%] min-w-40 shrink-0 snap-start md:w-auto md:min-w-0"
        >
          <ProductCard
            product={product}
            locale={locale}
            photoSizes={CARD_SIZES}
          />
        </div>
      ))}
    </div>
  );
}
