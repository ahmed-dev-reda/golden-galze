"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type BaseSyntheticEvent,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { createOrder } from "@/app/actions/orders";
import {
  cleanAddressPart,
  formatDeliveryAddress,
} from "@/lib/settings/address";
import {
  arabicWeekdayLabel,
  type PreorderDateOption,
} from "@/lib/order/preorder-dates";
import type { StorefrontSettings } from "@/lib/settings/storefront-settings";
import { groupDeliveryAreas } from "@/lib/delivery-areas";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import {
  createCheckoutSchema,
  type CheckoutFormValues,
} from "@/lib/validations/checkout";
import { selectCartSubtotal, useCartStore } from "@/store/cart-store";
import { CheckoutCollapsibleCard } from "./checkout-collapsible-card";
import {
  CheckoutAddressFields,
  CheckoutPersonalFields,
} from "./checkout-fields";
import { CheckoutLocation } from "./checkout-location";
import { CheckoutOrderSummary } from "./checkout-order-summary";
import { CheckoutPayment } from "./checkout-payment";

type CheckoutFormProps = {
  settings: StorefrontSettings;
  todayDate: string;
  preorderDates: PreorderDateOption[];
  /** Free delivery when the cart subtotal reaches this amount; 0 disables it. */
  freeDeliveryThreshold?: number;
};

const confirmationStorageKey = "golden-glaze-last-order";

export function CheckoutForm({
  settings,
  todayDate,
  preorderDates,
  freeDeliveryThreshold = 0,
}: CheckoutFormProps) {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const subtotal = useCartStore(selectCartSubtotal);
  const mode = useCartStore((state) => state.mode);
  const preorderDate = useCartStore((state) => state.preorderDate);
  const setPreorderDate = useCartStore((state) => state.setPreorderDate);
  const clearCart = useCartStore((state) => state.clearCart);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  // A ref protects against a double submit before React re-renders the button.
  const submitLockRef = useRef(false);

  const deliveryGovernorates = useMemo(
    () => groupDeliveryAreas(settings.deliveryAreas),
    [settings.deliveryAreas],
  );

  const validationSchema = useMemo(
    () =>
      createCheckoutSchema({
        instapayEnabled: settings.instapayEnabled,
        cashOnDeliveryEnabled: settings.cashOnDeliveryEnabled,
        deliveryAreas: settings.deliveryAreas,
        allowedDeliveryDates: [
          todayDate,
          ...preorderDates.map((option) => option.value),
        ],
      }),
    [
      settings.instapayEnabled,
      settings.cashOnDeliveryEnabled,
      settings.deliveryAreas,
      todayDate,
      preorderDates,
    ],
  );

  const methods = useForm<CheckoutFormValues>({
    resolver: zodResolver(validationSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      phone: "",
      alternatePhone: "",
      city: deliveryGovernorates[0]?.areas[0]?.key ?? "",
      governorate: deliveryGovernorates[0]?.name ?? "",
      street: "",
      buildingName: "",
      apartment: "",
      floor: "",
      landmark: "",
      notes: "",
      paymentMethod: settings.cashOnDeliveryEnabled ? "cash" : "instapay",
      customerLocationUrl: "",
      deliveryDate:
        mode === "preorder"
          ? (preorderDates[0]?.value ?? todayDate)
          : todayDate,
      paymentProof: null,
    },
  });
  const {
    register,
    handleSubmit: handleFormSubmit,
    setValue,
    clearErrors,
    control,
  } = methods;

  const city = useWatch({ control, name: "city" });

  const selectedDeliveryOption =
    preorderDates.find((option) => option.value === preorderDate) ??
    preorderDates[0];
  const selectedDeliveryDate =
    mode === "preorder"
      ? (selectedDeliveryOption?.value ?? todayDate)
      : todayDate;

  useEffect(() => {
    setValue("deliveryDate", selectedDeliveryDate, {
      shouldValidate: false,
      shouldDirty: false,
    });
  }, [selectedDeliveryDate, setValue]);

  const stockIsValid =
    mode === "preorder" ||
    items.every(
      (item) => item.stockLimit !== null && item.quantity <= item.stockLimit,
    );

  const qualifiesForFreeDelivery =
    freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold;
  const deliveryFee =
    city && !qualifiesForFreeDelivery
      ? (settings.deliveryFees[city] ?? settings.deliveryFee)
      : 0;
  const total = subtotal + deliveryFee;
  const hasPaymentMethod =
    settings.cashOnDeliveryEnabled || settings.instapayEnabled;
  const canSubmit =
    settings.orderingEnabled &&
    hasPaymentMethod &&
    settings.deliveryAreas.length > 0 &&
    hasHydrated &&
    items.length > 0 &&
    stockIsValid;

  async function onSubmit(
    values: CheckoutFormValues,
    event?: BaseSyntheticEvent,
  ) {
    if (submitLockRef.current) return;
    setSubmitError("");

    if (!hasHydrated || items.length === 0) {
      setSubmitError("السلة فارغة. أضف منتجات قبل تأكيد الطلب.");
      return;
    }
    if (!stockIsValid) {
      setSubmitError(
        "الكمية المطلوبة أكبر من المتاح اليوم، أو لم يُحدد مخزون اليوم بعد. راجع السلة.",
      );
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    let orderSucceeded = false;
    try {
      const form = event?.currentTarget;
      const formData =
        form instanceof HTMLFormElement ? new FormData(form) : new FormData();
      const street = cleanAddressPart(values.street);
      const buildingName = cleanAddressPart(values.buildingName);
      const apartment = cleanAddressPart(values.apartment);
      const floor = cleanAddressPart(values.floor);
      const landmark = cleanAddressPart(values.landmark);
      const cityValue = values.city.trim();
      const governorate = values.governorate;
      const detailAddress = formatDeliveryAddress({
        area: "",
        governorate,
        street,
        buildingName,
        apartment,
        floor,
        landmark,
      });

      // Send the separated fields and the detail text. The server rebuilds the
      // final address and the RPC prepends the area from p_city.
      formData.set("name", values.name.trim());
      formData.set("phone", values.phone.trim());
      formData.set("alternatePhone", values.alternatePhone?.trim() ?? "");
      formData.set("city", cityValue);
      formData.set("governorate", governorate);
      formData.set("street", street);
      formData.set("buildingName", buildingName);
      formData.set("apartment", apartment);
      formData.set("floor", floor);
      formData.set("landmark", landmark);
      formData.set("notes", values.notes?.trim() ?? "");
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("address", detailAddress);
      formData.set("orderMode", mode);
      formData.set("deliveryDate", values.deliveryDate);
      formData.set("customerLocationUrl", values.customerLocationUrl.trim());
      formData.set(
        "items",
        JSON.stringify(
          items.map(({ id, quantity, name }) => ({
            id,
            quantity,
            mode,
            name,
          })),
        ),
      );
      if (values.paymentProof) {
        formData.set("paymentProof", values.paymentProof);
      } else {
        formData.delete("paymentProof");
      }

      const result = await createOrder(formData);
      if (!result.ok && !("orderCreated" in result)) {
        setSubmitError(result.message);
        return;
      }
      const completedOrder = result;

      const summary = {
        orderId: completedOrder.orderId,
        subtotal: completedOrder.subtotal,
        deliveryFee: completedOrder.deliveryFee,
        total: completedOrder.total,
        paymentMethod: completedOrder.paymentMethod,
        receiptUploaded:
          "proofUploaded" in completedOrder
            ? completedOrder.proofUploaded
            : false,
        orderMode: mode,
        items: items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.price,
          imageUrl: item.image_url,
        })),
        notes: values.notes?.trim() ?? "",
        deliveryArea: cityValue,
        address: detailAddress,
        customerLocationUrl: values.customerLocationUrl.trim(),
        fulfillmentDate: values.deliveryDate,
        fulfillmentLabel: `${arabicWeekdayLabel(values.deliveryDate)} — ${values.deliveryDate}`,
        customerName: values.name.trim(),
        customerPhone: values.phone.trim(),
      };

      try {
        sessionStorage.setItem(confirmationStorageKey, JSON.stringify(summary));
      } catch {
        // Ignore storage failures; the confirmation page can use the server data.
      }

      clearCart();
      orderSucceeded = true;
      router.push(
        `/order-confirmation?orderId=${encodeURIComponent(completedOrder.orderId)}&orderNumber=${encodeURIComponent(completedOrder.orderNumber)}`,
      );
    } catch {
      setSubmitError(
        "تعذر الاتصال بالخادم. لم نتمكن من تأكيد الطلب، حاول مرة أخرى.",
      );
    } finally {
      // Keep the guard active after a successful order so a fast second click
      // cannot create a duplicate while the confirmation page loads.
      if (!orderSucceeded) {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }
    }
  }

  return (
    <FormProvider {...methods}>
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-7 sm:py-10">
        <Reveal>
          <h1 className="mb-2 text-[27px] font-bold">بيانات التوصيل والدفع</h1>
          <p className="mb-3 text-sm leading-7 text-muted">
            اكتب بياناتك واختار طريقة الدفع المناسبة.
          </p>
        </Reveal>

        {!settings.orderingEnabled && (
          <p
            className="mb-5 rounded-md bg-[#fff6e8] p-3 text-sm text-[#72511f]"
            role="status"
          >
            {settings.closedMessage || "المتجر لا يستقبل الطلبات حاليًا."}
          </p>
        )}
        {!hasPaymentMethod && (
          <p
            className="mb-5 rounded-md bg-[#fff6e8] p-3 text-sm text-[#72511f]"
            role="status"
          >
            لا توجد طرق دفع متاحة حاليًا. يرجى التواصل مع المتجر.
          </p>
        )}
        {settings.deliveryAreas.length === 0 && (
          <p
            className="mb-5 rounded-md bg-[#fff6e8] p-3 text-sm text-[#72511f]"
            role="status"
          >
            مناطق التوصيل غير متاحة حاليًا.
          </p>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,.7fr)] ">
          <form
            className="rounded-[10px] border border-line bg-white p-4 sm:p-5"
            onSubmit={(event) => {
              void handleFormSubmit(onSubmit)(event);
            }}
            noValidate
          >
            <span className="mx-auto mb-4 block w-fit max-w-full rounded-2xl bg-brand px-3 py-1.5 text-center text-[15px] text-white">
              {deliveryGovernorates.length === 0
                ? "مناطق التوصيل غير متاحة حاليًا"
                : deliveryGovernorates.length === 1
                  ? `ملحوظة: احنا حاليا مبنوصلش غير لمحافظة ${deliveryGovernorates[0].name}`
                  : `ملحوظة: التوصيل متاح في ${deliveryGovernorates
                      .map((governorate) => governorate.name)
                      .join("، ")}`}
            </span>
            <input type="hidden" name="orderMode" value={mode} />
            <input type="hidden" {...register("deliveryDate")} />
            <input type="hidden" {...register("customerLocationUrl")} />
            <div className="flex flex-col gap-5">
              <CheckoutCollapsibleCard step={1} title="بياناتي">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CheckoutPersonalFields />
                </div>
              </CheckoutCollapsibleCard>

              <CheckoutCollapsibleCard step={2} title="مكان التوصيل">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CheckoutAddressFields
                    deliveryGovernorates={deliveryGovernorates}
                  />
                  <CheckoutLocation />
                </div>
              </CheckoutCollapsibleCard>

              <CheckoutCollapsibleCard step={3} title="تأكيد الطلب">
                {mode === "preorder" && preorderDates.length > 0 && (
                  <div className="mb-4 rounded-md border border-line bg-white p-3">
                    <p className="mb-2 text-[13px] font-semibold text-[#493a34]">
                      اختار تاريخ الاستلام
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {preorderDates.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={
                            selectedDeliveryOption?.value === option.value
                          }
                          onClick={() => {
                            setPreorderDate(option.value);
                            clearErrors("deliveryDate");
                          }}
                          className={cn(
                            "min-h-10 rounded-md border px-3 text-[12px] font-semibold transition-colors",
                            selectedDeliveryOption?.value === option.value
                              ? "border-brand bg-brand text-white"
                              : "border-field-line bg-white text-warm hover:bg-brand-light",
                          )}
                        >
                          {option.displayLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CheckoutPayment settings={settings} />
                </div>

                {submitError && (
                  <p
                    className="mt-4 rounded-md bg-[#fff1f1] p-3 text-sm text-[#9b2939]"
                    role="alert"
                  >
                    {submitError}
                  </p>
                )}

                {!stockIsValid && (
                  <p className="mt-4 text-[12px] text-[#8a5a1f]" role="status">
                    الكمية المطلوبة غير متاحة اليوم، أو لم يُحدد مخزون اليوم
                    بعد.
                  </p>
                )}
                <button
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-30 sm:w-auto"
                  type="submit"
                  disabled={!canSubmit || isSubmitting}
                >
                  {isSubmitting ? "جارٍ تأكيد الطلب..." : "تأكيد الطلب"}
                </button>
              </CheckoutCollapsibleCard>
            </div>
          </form>
          <CheckoutOrderSummary
            items={items}
            hasHydrated={hasHydrated}
            subtotal={subtotal}
            deliveryFee={deliveryFee}
            freeDelivery={Boolean(city) && qualifiesForFreeDelivery}
            city={city}
            total={total}
          />
        </div>
      </main>
    </FormProvider>
  );
}
