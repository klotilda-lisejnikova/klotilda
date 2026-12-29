import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  COMPLAINTS_ANCHOR,
  LEGAL_PATHS,
  legalVersionPath,
} from "@klotilda/domain";
import { Link } from "@/i18n/navigation";
import CartLine from "@/components/shop/CartLine";
import { isBlocked, type CartItem } from "@/store/cart.store";
import OrderTotals from "./OrderTotals";
import StepHeading from "./StepHeading";
import { CheckoutData } from "./types";

/**
 * `cartChanged`: the shop refused the lines as they were; `termsChanged`: new terms were published
 * meanwhile; `tooMany`: the rate limit; `shopClosed`: the shop stopped taking orders; `failed`:
 * anything else.
 */
export type SubmitError =
  "cartChanged" | "termsChanged" | "tooMany" | "shopClosed" | "failed";

const ERROR_MESSAGES = {
  cartChanged: "errorChanged",
  termsChanged: "errorTermsChanged",
  tooMany: "errorTooMany",
  shopClosed: "errorShopClosed",
  failed: "error",
} as const;

/** What the customer filled in, for a last look: the address only when there is a delivery. */
function contactLines(data: CheckoutData): string[] {
  return [
    `${data.customerFirstName} ${data.customerLastName}`,
    data.customerEmail,
    data.customerPhone,
    data.shippingKind === "delivery"
      ? `${data.street}, ${data.zip} ${data.city}`
      : "",
  ].filter((line) => line.trim() !== "");
}

interface Props {
  data: CheckoutData;
  onChange: (data: Partial<CheckoutData>) => void;
  items: CartItem[];
  onSubmit: () => void;
  onBack: () => void;
  loading: boolean;
  error: SubmitError | null;
  /** The terms version in force, linked exactly; `null` while it loads, `"error"` if unreadable. */
  termsVersion: string | null | "error";
}

export default function SummaryStep({
  data,
  onChange,
  items,
  onSubmit,
  onBack,
  loading,
  error,
  termsVersion,
}: Props) {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");
  const blocked = items.some(isBlocked);
  const termsBox = useRef<HTMLInputElement>(null);
  const [termsMissing, setTermsMissing] = useState(false);

  /** Without the terms ticked the order doesn't go: say so at the box instead. */
  const submit = () => {
    if (!data.termsAccepted) {
      setTermsMissing(true);
      termsBox.current?.focus();
      return;
    }
    onSubmit();
  };

  const termsKnown = termsVersion !== null && termsVersion !== "error";
  const termsPath = termsKnown
    ? legalVersionPath("terms", termsVersion)
    : LEGAL_PATHS.terms;

  // Opens in a new tab: the filled-in checkout stays where it is.
  const legalLink = (href: string, chunks: ReactNode) => (
    <Link
      href={href}
      target="_blank"
      className="text-moss underline underline-offset-2"
    >
      {chunks}
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <StepHeading title={t("headings.summary")} />

      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <CartLine key={item.productId} item={item} />
        ))}
      </ul>

      <OrderTotals items={items} data={data} />

      <dl className="border-t border-stone-200 pt-4 text-sm text-stone-700">
        <dt className="font-medium text-stone-800">{t("steps.contact")}</dt>
        {contactLines(data).map((line) => (
          <dd key={line} className="break-words">
            {line}
          </dd>
        ))}
      </dl>

      {/* Notes */}
      <div className="flex flex-col gap-1">
        <label htmlFor="checkout-notes" className="text-sm text-stone-700">
          {t("summary.notes")}
        </label>
        <textarea
          id="checkout-notes"
          value={data.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          rows={3}
          className="focus:border-moss resize-none border border-stone-400 bg-white px-3 py-2 text-base text-stone-800 outline-none"
        />
      </div>

      {/* The terms: ticked by the customer, never in advance (§ 1826a of the Civil Code). */}
      <div className="flex flex-col gap-3 border-t border-stone-200 pt-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-stone-600">
          <input
            ref={termsBox}
            type="checkbox"
            checked={data.termsAccepted}
            onChange={(e) => {
              onChange({ termsAccepted: e.target.checked });
              if (e.target.checked) setTermsMissing(false);
            }}
            aria-invalid={termsMissing}
            aria-describedby={termsMissing ? "checkout-terms-error" : undefined}
            className="accent-moss mt-1 h-4 w-4 shrink-0"
          />
          <span>
            {t.rich("summary.terms", {
              terms: (chunks) => legalLink(termsPath, chunks),
              complaints: (chunks) =>
                legalLink(`${termsPath}#${COMPLAINTS_ANCHOR}`, chunks),
            })}
          </span>
        </label>
        {termsMissing && (
          <p
            id="checkout-terms-error"
            className="text-sm text-rose-600"
            role="alert"
          >
            {t("summary.termsRequired")}
          </p>
        )}
        <p className="text-sm leading-relaxed text-stone-600">
          {t.rich("summary.privacy", {
            privacy: (chunks) => legalLink(LEGAL_PATHS.privacy, chunks),
          })}
        </p>
      </div>

      {termsVersion === "error" && (
        <p className="text-sm text-rose-600" role="alert">
          {t("error")}
        </p>
      )}

      {blocked ? (
        <p className="text-sm text-rose-600" role="alert">
          {tCart("blocked")}
        </p>
      ) : (
        error && (
          <p className="text-sm text-rose-600" role="alert">
            {t(ERROR_MESSAGES[error])}
          </p>
        )
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={loading || blocked || !termsKnown}
          className="bg-moss hover:bg-moss-deep min-h-13 px-4 text-base font-medium text-[#fafaf8] transition-colors disabled:opacity-40"
        >
          {loading ? t("loading") : t("summary.confirm")}
        </button>
        <button
          type="button"
          onClick={onBack}
          disabled={loading}
          className="text-moss-deep min-h-11 text-sm underline underline-offset-4 hover:text-stone-900 disabled:opacity-40"
        >
          {t("back")}
        </button>
      </div>
    </div>
  );
}
