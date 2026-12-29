import { useTranslations } from "next-intl";

/** How many pieces there are: the last one, so many left, or none. */
export default function StockLabel({ stockCount }: { stockCount: number }) {
  const t = useTranslations("shop");
  if (stockCount <= 0) {
    return <span className="text-stone-600">{t("soldOutNote")}</span>;
  }
  return (
    <span className="text-moss-deep">
      {stockCount === 1
        ? t("lastPieceOriginal")
        : t("piecesInStock", { count: stockCount })}
    </span>
  );
}
