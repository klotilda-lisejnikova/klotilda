"use client";

import { useTranslations } from "next-intl";
import { useShopStatus } from "./ShopStatusProvider";

/** Says that the shop takes no orders now, and what the admin wrote about it; nothing otherwise. */
export default function PausedNotice({
  className = "",
}: {
  className?: string;
}) {
  const t = useTranslations("shop");
  const { mode, message } = useShopStatus();
  if (mode !== "paused") return null;

  return (
    <div
      role="note"
      className={`border border-[#d9c9ae] bg-[#f3ebdd] px-4 py-3 text-sm text-stone-700 ${className}`}
    >
      <p className="font-medium">{t("paused")}</p>
      {message && <p className="mt-1 whitespace-pre-line">{message}</p>}
    </div>
  );
}
