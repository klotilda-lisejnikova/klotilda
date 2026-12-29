import { useTranslations } from "next-intl";
import StepButtons from "./StepButtons";
import StepHeading from "./StepHeading";
import { CheckoutData } from "./types";

interface Props {
  data: CheckoutData;
  /** The chosen shipping has come to need an address since the customer was here. */
  addressMissing: boolean;
  onChange: (data: Partial<CheckoutData>) => void;
  onNext: () => void;
  onBack: () => void;
}

interface FieldOptions {
  required?: boolean;
  type?: string;
  /** The browser's autofill hint, so saved contact details fill in with one tap. */
  autoComplete: string;
}

export default function ContactStep({
  data,
  addressMissing,
  onChange,
  onNext,
  onBack,
}: Props) {
  const t = useTranslations("checkout");
  const needsAddress = data.shippingKind === "delivery";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNext();
  };

  const field = (
    key: keyof CheckoutData,
    label: string,
    opts: FieldOptions,
  ) => {
    const id = `checkout-${key}`;
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm text-stone-700">
          {label}
        </label>
        <input
          id={id}
          name={key}
          type={opts.type ?? "text"}
          autoComplete={opts.autoComplete}
          value={(data[key] as string) ?? ""}
          onChange={(e) => onChange({ [key]: e.target.value })}
          required={opts.required}
          className="focus:border-moss focus:ring-moss min-h-12 border border-stone-400 bg-white px-3 text-base text-stone-800 outline-none focus:ring-1"
        />
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <StepHeading
        title={t("headings.contact")}
        hint={needsAddress ? undefined : t("contact.pickup")}
      />
      {addressMissing && (
        <p className="text-sm text-amber-800" role="alert">
          {t("contact.addressMissing")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-4">
        {field("customerFirstName", t("contact.firstName"), {
          required: true,
          autoComplete: "given-name",
        })}
        {field("customerLastName", t("contact.lastName"), {
          required: true,
          autoComplete: "family-name",
        })}
      </div>
      {field("customerEmail", t("contact.email"), {
        required: true,
        type: "email",
        autoComplete: "email",
      })}
      {field("customerPhone", t("contact.phone"), {
        type: "tel",
        autoComplete: "tel",
      })}
      {needsAddress && (
        <fieldset className="mt-2 flex flex-col gap-4">
          <legend className="mb-3 text-base font-medium text-stone-800">
            {t("contact.address")}
          </legend>
          {field("street", t("contact.street"), {
            required: true,
            autoComplete: "street-address",
          })}
          <div className="grid grid-cols-2 gap-4">
            {field("city", t("contact.city"), {
              required: true,
              autoComplete: "address-level2",
            })}
            {field("zip", t("contact.zip"), {
              required: true,
              autoComplete: "postal-code",
            })}
          </div>
        </fieldset>
      )}
      <div className="mt-2">
        <StepButtons onBack={onBack} />
      </div>
    </form>
  );
}
