import { useTranslations } from "next-intl";
import { CHECKOUT_STEPS, type CheckoutStep } from "./steps";

/** Where the customer is: a bar per step, each with its name. */
export default function StepIndicator({ current }: { current: CheckoutStep }) {
  const t = useTranslations("checkout.steps");
  const reached = CHECKOUT_STEPS.indexOf(current);

  return (
    <ol className="grid grid-cols-4 gap-1.5 text-center text-xs md:text-sm">
      {CHECKOUT_STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={step === current ? "step" : undefined}
          className="text-stone-600 aria-[current=step]:font-semibold aria-[current=step]:text-stone-900"
        >
          <span
            aria-hidden="true"
            className={`mb-2 block h-1 ${index <= reached ? "bg-moss" : "bg-[#ddd3c2]"}`}
          />
          {t(step)}
        </li>
      ))}
    </ol>
  );
}
