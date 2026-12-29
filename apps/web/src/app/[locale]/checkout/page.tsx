"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@eleansphere/entity-core";
import {
  paymentFitsShipping,
  SHOP_CLOSED,
  TERMS_CHANGED,
} from "@klotilda/domain";
import {
  checkout,
  CheckoutResponse,
  listLegalVersions,
  listPaymentMethods,
  listShippingMethods,
  PaymentMethod,
  ShippingMethod,
} from "@/services";
import {
  isBlocked,
  useCart,
  useCartStore,
  useMounted,
} from "@/store/cart.store";
import { useCartCheck } from "@/store/use-cart-check";
import StepIndicator from "@/components/checkout/StepIndicator";
import ContactStep from "@/components/checkout/ContactStep";
import ShippingStep from "@/components/checkout/ShippingStep";
import PaymentStep from "@/components/checkout/PaymentStep";
import SummaryStep, {
  type SubmitError,
} from "@/components/checkout/SummaryStep";
import PaymentResult from "@/components/checkout/PaymentResult";
import PausedNotice from "@/components/shop/PausedNotice";
import { useShopStatus } from "@/components/shop/ShopStatusProvider";
import CartLine from "@/components/shop/CartLine";
import EmptyCheckout from "@/components/checkout/EmptyCheckout";
import {
  OrderOverviewAside,
  OrderOverviewLine,
} from "@/components/checkout/OrderOverview";
import type { CheckoutStep } from "@/components/checkout/steps";
import { CheckoutData, INITIAL_CHECKOUT } from "@/components/checkout/types";

/** The API refuses an order whose lines no longer match the shop (sold out, gone, bad quantity). */
const CART_OUT_OF_DATE = [400, 409];
/** Too many orders from this browser's address or to this e-mail. */
const TOO_MANY_REQUESTS = 429;

/** An order without a shipping method, and one without a payment method. */
const NO_SHIPPING = {
  shippingMethod: "",
  shippingName: "",
  shippingPrice: 0,
  shippingKind: null,
} satisfies Partial<CheckoutData>;
const NO_PAYMENT = {
  paymentMethod: "",
  paymentName: "",
  paymentFee: 0,
} satisfies Partial<CheckoutData>;

/** Whether the customer has filled in where a parcel goes. */
const hasAddress = ({ street, city, zip }: CheckoutData) =>
  [street, city, zip].every((part) => part.trim() !== "");

/** The terms version in force, which the summary links and the order agrees to. */
async function currentTermsVersion(): Promise<string> {
  const [current] = await listLegalVersions("terms");
  if (!current) throw new Error("No terms are published");
  return current.version;
}

/** The terms version: `null` while it loads, `"error"` if it can't be read (no order then). */
type TermsVersion = string | null | "error";

/** Reads the terms version in force once; `reload` reads it again (new terms were published). */
function useTermsVersion() {
  const [version, setVersion] = useState<TermsVersion>(null);
  const reload = async () => {
    setVersion(null);
    setVersion(await currentTermsVersion().catch(() => "error" as const));
  };
  useEffect(() => {
    let current = true;
    currentTermsVersion()
      .then((loaded) => current && setVersion(loaded))
      .catch(() => current && setVersion("error"));
    return () => {
      current = false;
    };
  }, []);
  return [version, reload] as const;
}

/** A list the step reads: `null` while it loads, `"error"` if that failed. */
type Loaded<T> = T[] | null | "error";

/** Loads a list once, for as long as the page is open. */
function useLoaded<T>(load: () => Promise<T[]>) {
  const [list, setList] = useState<Loaded<T>>(null);
  useEffect(() => {
    let current = true;
    load()
      .then((rows) => current && setList(rows))
      .catch(() => current && setList("error"));
    return () => {
      current = false;
    };
  }, [load]);
  return [list, setList] as const;
}

export default function CheckoutPage() {
  const t = useTranslations("checkout");
  const mounted = useMounted();
  const items = useCart();
  const { mode } = useShopStatus();
  const clearCart = useCartStore((state) => state.clearCart);
  // The cart may have waited in the browser for days: check prices and stock on arrival.
  const { check } = useCartCheck(mounted);
  const [step, setStep] = useState<CheckoutStep>("shipping");
  const [data, setData] = useState<CheckoutData>(INITIAL_CHECKOUT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SubmitError | null>(null);
  const [result, setResult] = useState<CheckoutResponse | null>(null);
  // Read live, not baked into the page: the admin may change a price or hide a method any time.
  const [shippingMethods, setShippingMethods] =
    useLoaded<ShippingMethod>(listShippingMethods);
  const [paymentMethods, setPaymentMethods] =
    useLoaded<PaymentMethod>(listPaymentMethods);

  // Read live too: the summary links exactly the version the customer agrees to, and the order
  // goes only with it.
  const [termsVersion, reloadTerms] = useTermsVersion();

  /** Set when the chosen method went away meanwhile: its step says so and asks for another. */
  const [shippingGone, setShippingGone] = useState(false);
  const [paymentGone, setPaymentGone] = useState(false);
  /** Set when the chosen shipping turned out to need an address the customer hasn't given. */
  const [addressMissing, setAddressMissing] = useState(false);

  const content = useRef<HTMLElement>(null);
  /**
   * The page and each step show from the top; a new step's heading takes the focus, so a screen
   * reader reads it out.
   */
  const shown = useRef<CheckoutStep | "result">(step);
  const showing = result ? "result" : step;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (shown.current === showing) return;
    shown.current = showing;
    content.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [showing]);

  // Whoever empties the cart on a later step and adds something again starts from the first one.
  const isEmpty = mounted && items.length === 0;
  useEffect(() => {
    if (isEmpty) setStep("shipping");
  }, [isEmpty]);

  const changed = items.filter((item) => item.issue);

  const update = (patch: Partial<CheckoutData>) =>
    setData((prev) => ({ ...prev, ...patch }));

  /**
   * A payment method chosen before may not go with the new shipping (cash needs a pickup): it is
   * dropped, so its name and fee don't stay in the total.
   */
  const chooseShipping = (patch: Partial<CheckoutData>) => {
    setShippingGone(false);
    const chosen =
      Array.isArray(paymentMethods) &&
      paymentMethods.find((method) => method.code === data.paymentMethod);
    const fits =
      chosen &&
      patch.shippingKind &&
      paymentFitsShipping(chosen.kind, patch.shippingKind);
    update({
      ...patch,
      ...(!fits && NO_PAYMENT),
    });
  };

  /**
   * The methods as the API offers them now: prices are taken over, and a chosen method that is gone
   * (or a payment that no longer fits the shipping) leaves the order. The customer goes back to the
   * first step that needs them again, which says why.
   */
  const refreshMethods = (
    shipping: ShippingMethod[],
    payment: PaymentMethod[],
  ) => {
    setShippingMethods(shipping);
    setPaymentMethods(payment);
    const ship = shipping.find((method) => method.code === data.shippingMethod);
    const pay = payment.find(
      (method) =>
        method.code === data.paymentMethod &&
        (!ship || paymentFitsShipping(method.kind, ship.kind)),
    );
    update({
      ...(ship
        ? { shippingPrice: ship.price, shippingKind: ship.kind }
        : NO_SHIPPING),
      ...(pay ? { paymentFee: pay.fee } : NO_PAYMENT),
    });
    const addressNeeded = ship?.kind === "delivery" && !hasAddress(data);
    setShippingGone(!ship);
    setAddressMissing(addressNeeded);
    setPaymentGone(!pay);
    if (!ship) setStep("shipping");
    else if (addressNeeded) setStep("contact");
    else if (!pay) setStep("payment");
    else setError("cartChanged");
  };

  /** New terms were published meanwhile: link them, and the customer agrees to them anew. */
  const termsChanged = async () => {
    update({ termsAccepted: false });
    await reloadTerms();
    setError("termsChanged");
  };

  const handleSubmit = async () => {
    if (
      items.some(isBlocked) ||
      !data.termsAccepted ||
      termsVersion === null ||
      termsVersion === "error"
    )
      return;
    setLoading(true);
    setError(null);
    try {
      // Only what was chosen goes out: the API prices the order itself.
      const placed = await checkout({
        customerFirstName: data.customerFirstName,
        customerLastName: data.customerLastName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone || undefined,
        // No address for an order the customer picks up, even if one was typed in before.
        ...(data.shippingKind === "delivery" && {
          street: data.street,
          city: data.city,
          zip: data.zip,
        }),
        shippingMethod: data.shippingMethod,
        paymentMethod: data.paymentMethod,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
        notes: data.notes || undefined,
        termsAccepted: true,
        termsVersion,
      });
      clearCart();
      setResult(placed);
    } catch (err) {
      if (err instanceof ApiError && err.status === TERMS_CHANGED) {
        await termsChanged();
      } else if (err instanceof ApiError && err.status === TOO_MANY_REQUESTS) {
        setError("tooMany");
      } else if (err instanceof ApiError && err.status === SHOP_CLOSED) {
        setError("shopClosed");
      } else if (
        err instanceof ApiError &&
        CART_OUT_OF_DATE.includes(err.status)
      ) {
        // Something changed meanwhile: refresh the lines and the methods, so the summary shows
        // what and why.
        const [, shipping, payment] = await Promise.all([
          check(),
          listShippingMethods().catch(() => null),
          listPaymentMethods().catch(() => null),
        ]);
        if (shipping && payment) refreshMethods(shipping, payment);
        else setError("cartChanged");
      } else {
        setError("failed");
      }
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <section ref={content} className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <PaymentResult result={result} />
      </section>
    );
  }

  if (!mounted) {
    return <div className="min-h-[60vh]" aria-busy="true" />;
  }

  if (mode === "paused") {
    return (
      <div className="mx-auto max-w-lg px-4 py-32">
        <PausedNotice />
      </div>
    );
  }

  if (isEmpty) return <EmptyCheckout />;

  /** The last step lists every line itself. */
  const isSummary = step === "summary";

  return (
    <>
      {!isSummary && <OrderOverviewLine items={items} data={data} />}
      <div
        className={`mx-auto px-4 pt-6 pb-16 md:pt-12 md:pb-24 ${
          isSummary
            ? "max-w-xl"
            : "max-w-xl lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14 lg:px-8"
        }`}
      >
        <section ref={content}>
          <div className="mb-8">
            <StepIndicator current={step} />
          </div>

          {/* Before the form, not only on the summary: a change found on arrival shows at once. */}
          {changed.length > 0 && !isSummary && (
            <div
              className="mb-8 border border-amber-200 bg-amber-50/60 px-4 pt-4"
              role="status"
            >
              <p className="mb-3 text-sm text-stone-700">
                {t("cartChangedTitle")}
              </p>
              <ul className="flex flex-col gap-4">
                {changed.map((item) => (
                  <CartLine key={item.productId} item={item} />
                ))}
              </ul>
            </div>
          )}

          {step === "shipping" && (
            <ShippingStep
              data={data}
              methods={shippingMethods}
              gone={shippingGone}
              onChange={chooseShipping}
              onNext={() => setStep("contact")}
            />
          )}
          {step === "contact" && (
            <ContactStep
              data={data}
              addressMissing={addressMissing}
              onChange={update}
              onNext={() => {
                setAddressMissing(false);
                setStep("payment");
              }}
              onBack={() => setStep("shipping")}
            />
          )}
          {step === "payment" && (
            <PaymentStep
              data={data}
              methods={paymentMethods}
              gone={paymentGone}
              onChange={(patch) => {
                setPaymentGone(false);
                update(patch);
              }}
              onNext={() => setStep("summary")}
              onBack={() => setStep("contact")}
            />
          )}
          {isSummary && (
            <SummaryStep
              data={data}
              onChange={update}
              items={items}
              onSubmit={handleSubmit}
              onBack={() => setStep("payment")}
              loading={loading}
              error={error}
              termsVersion={termsVersion}
            />
          )}
        </section>

        {!isSummary && <OrderOverviewAside items={items} data={data} />}
      </div>
    </>
  );
}
