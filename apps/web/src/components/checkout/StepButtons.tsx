import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

interface Props {
  /** The step before; without one the way back leads to the shop. */
  onBack?: () => void;
  /** Without it the button submits the form it stands in. */
  onNext?: () => void;
  disabled?: boolean;
}

/** The way on, and under it the way back. */
export default function StepButtons({ onBack, onNext, disabled }: Props) {
  const t = useTranslations("checkout");
  const backClass =
    "text-moss-deep flex min-h-11 items-center justify-center text-sm underline underline-offset-4 hover:text-stone-900";

  return (
    <div className="flex flex-col gap-2">
      <button
        type={onNext ? "button" : "submit"}
        onClick={onNext}
        disabled={disabled}
        className="bg-moss hover:bg-moss-deep min-h-13 text-base font-medium text-[#fafaf8] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t("next")}
      </button>
      {onBack ? (
        <button type="button" onClick={onBack} className={backClass}>
          {t("back")}
        </button>
      ) : (
        <Link href="/shop" className={backClass}>
          {t("backToShop")}
        </Link>
      )}
    </div>
  );
}
