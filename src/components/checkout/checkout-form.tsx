"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createOrder } from "@/app/actions/orders";
import { formatPrice, productName } from "@/lib/format";
import {
  arabicWeekdayLabel,
  type PreorderDateOption,
} from "@/lib/preorder-dates";
import type { StorefrontSettings } from "@/lib/storefront-settings";
import { selectCartSubtotal, useCartStore } from "@/store/cart-store";

type CheckoutFormProps = {
  settings: StorefrontSettings;
  todayDate: string;
  preorderDates: PreorderDateOption[];
};

const fieldClass =
  "min-h-[43px] w-full rounded-md border border-field-line bg-white px-3 py-2";
const labelClass = "text-[13px] font-semibold text-[#493a34]";
const confirmationStorageKey = "golden-glaze-last-order";
const maxAddressLength = 500;

function combineDeliveryAddress(city: string, detailed: string): string {
  const clean = (value: string) => value.trim().replace(/\s+/g, " ");
  const cityPart = clean(city);
  const detailedPart = clean(detailed);

  return [
    cityPart ? `المنطقة: ${cityPart}` : "",
    detailedPart ? `العنوان التفصيلي: ${detailedPart}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** رسالة عربية واضحة لكل سبب فشل في تحديد الموقع. */
function locationErrorMessage(code: number): string {
  if (code === 1) {
    return "تم رفض إذن الوصول للموقع. اسمح بالوصول من إعدادات المتصفح ثم حاول مرة أخرى، أو أكمل الطلب بدون تحديد الموقع.";
  }
  if (code === 2) {
    return "تعذر تحديد موقعك حاليًا. تأكد من تشغيل GPS أو الإنترنت وحاول مرة أخرى.";
  }
  if (code === 3) {
    return "استغرق تحديد الموقع وقتًا أطول من المتوقع. حاول مرة أخرى.";
  }
  return "تعذر تحديد موقعك. حاول مرة أخرى أو أكمل الطلب بدون تحديد الموقع.";
}

function mapsUrlFromCoordinates(latitude: number, longitude: number): string | null {
  const lat = Number(latitude.toFixed(6));
  const lng = Number(longitude.toFixed(6));
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return null;
  }
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export function CheckoutForm({
  settings,
  todayDate,
  preorderDates,
}: CheckoutFormProps) {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const subtotal = useCartStore(selectCartSubtotal);
  const mode = useCartStore((state) => state.mode);
  const preorderDate = useCartStore((state) => state.preorderDate);
  const setPreorderDate = useCartStore((state) => state.setPreorderDate);
  const clearCart = useCartStore((state) => state.clearCart);
  const [city, setCity] = useState(settings.deliveryAreas[0] ?? "");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "instapay">(
    settings.cashOnDeliveryEnabled ? "cash" : "instapay",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [locationUrl, setLocationUrl] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const selectedDeliveryOption =
    preorderDates.find((option) => option.value === preorderDate) ??
    preorderDates[0];
  const selectedDeliveryDate =
    mode === "preorder"
      ? (selectedDeliveryOption?.value ?? todayDate)
      : todayDate;

  const stockIsValid =
    mode === "preorder" ||
    items.every(
      (item) => item.stockLimit !== null && item.quantity <= item.stockLimit,
    );

  const deliveryFee = city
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

  function handleLocate() {
    setLocationError("");
    setLocationConfirmed(false);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError(
        "متصفحك لا يدعم تحديد الموقع. جرّب متصفحًا آخر أو أكمل الطلب بدون تحديد الموقع.",
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const url = mapsUrlFromCoordinates(
          position.coords.latitude,
          position.coords.longitude,
        );
        setIsLocating(false);
        if (!url) {
          setLocationError("تعذر قراءة إحداثيات موقعك. حاول مرة أخرى.");
          return;
        }
        setLocationUrl(url);
        setLocationConfirmed(true);
      },
      (geoError) => {
        setIsLocating(false);
        setLocationError(locationErrorMessage(geoError.code));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!hasHydrated || items.length === 0) {
      setError("السلة فارغة. أضف منتجات قبل تأكيد الطلب.");
      return;
    }
    if (!stockIsValid) {
      setError(
        "الكمية المطلوبة أكبر من المتاح اليوم، أو لم يُحدد مخزون اليوم بعد. راجع السلة.",
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData(event.currentTarget);
      const detailedAddress =
        typeof formData.get("address") === "string"
          ? String(formData.get("address"))
          : "";
      const fullAddress = combineDeliveryAddress(city, detailedAddress);
      if (fullAddress.length < 8) {
        setError("اكتب عنوان توصيل واضحًا قبل تأكيد الطلب.");
        return;
      }
      if (fullAddress.length > maxAddressLength) {
        setError(
          "العنوان الإجمالي (المنطقة + العنوان التفصيلي) تجاوز 500 حرف. قصّر العنوان التفصيلي حتى يُحفظ كاملًا دون حذف أي جزء.",
        );
        return;
      }
      // Only readable text goes to p_address; no coordinates are stored.
      // The existing RPC/customer logic keeps using v_full_address.
      formData.set("address", fullAddress);
      formData.set("orderMode", mode);
      formData.set("deliveryDate", selectedDeliveryDate);
      formData.set(
        "items",
        JSON.stringify(
          items.map(({ id, quantity }) => ({ id, quantity, mode })),
        ),
      );

      const result = await createOrder(formData);
      if (!result.ok && !("orderCreated" in result)) {
        setError(result.message);
        return;
      }
      const completedOrder = result;

      try {
        sessionStorage.setItem(
          confirmationStorageKey,
          JSON.stringify({
            orderId: completedOrder.orderId,
            subtotal: completedOrder.subtotal,
            deliveryFee: completedOrder.deliveryFee,
            total: completedOrder.total,
            paymentMethod: completedOrder.paymentMethod,
            receiptUploaded: false,
            orderMode: mode,
            items: items.map((item) => ({
              name: item.name,
              quantity: item.quantity,
              unitPrice: item.price,
            })),
            notes:
              typeof formData.get("notes") === "string"
                ? String(formData.get("notes")).trim()
                : "",
            deliveryArea: city,
            address: detailedAddress.trim(),
            fulfillmentDate: selectedDeliveryDate,
            fulfillmentLabel: `${arabicWeekdayLabel(selectedDeliveryDate)} — ${selectedDeliveryDate}`,

            customerName:
              typeof formData.get("name") === "string"
                ? String(formData.get("name")).trim()
                : "",
            customerPhone:
              typeof formData.get("phone") === "string"
                ? String(formData.get("phone")).trim()
                : "",
          }),
        );
      } catch (storageError) {
        console.error(
          "Unable to save the order confirmation summary.",
          storageError,
        );
      }
      clearCart();
      router.push(
        `/order-confirmation?orderId=${encodeURIComponent(completedOrder.orderId)}&orderNumber=${encodeURIComponent(completedOrder.orderNumber)}`,
      );
    } catch (submitError) {
      console.error("Checkout submission failed.", submitError);
      setError("تعذر الاتصال بالخادم. لم نتمكن من تأكيد الطلب، حاول مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-7 sm:py-10">
      <h1 className="mb-2 text-[27px] font-bold">بيانات التوصيل والدفع</h1>
      <p className="mb-3 text-sm leading-7 text-muted">
        اكتب بياناتك واختار طريقة الدفع المناسبة.
      </p>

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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,.7fr)]">
        <form
          className="rounded-[10px] border border-line bg-white p-4 sm:p-5"
          onSubmit={handleSubmit}
        >
          <input type="hidden" name="orderMode" value={mode} />
          <input
            type="hidden"
            name="deliveryDate"
            value={selectedDeliveryDate}
          />
          <input type="hidden" name="customerLocationUrl" value={locationUrl} />
          {mode === "preorder" && preorderDates.length > 0 && (
            <div className="mb-4 rounded-md border border-line p-3">
              <p className="mb-2 text-[13px] font-semibold text-[#493a34]">
                اختار تاريخ الاستلام
              </p>
              <div className="flex flex-wrap gap-2">
                {preorderDates.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={
                      selectedDeliveryOption?.value === option.value
                    }
                    onClick={() => setPreorderDate(option.value)}
                    className={`min-h-10 rounded-md border px-3 text-[12px] font-semibold transition-colors ${
                      selectedDeliveryOption?.value === option.value
                        ? "border-brand bg-brand text-white"
                        : "border-field-line bg-white text-warm hover:bg-brand-light"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="name"
            >
              الاسم
              <input
                className={fieldClass}
                id="name"
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="phone"
            >
              رقم الموبايل
              <input
                className={fieldClass}
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                required
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="alternate-phone"
            >
              رقم موبايل بديل (اختياري)
              <input
                className={fieldClass}
                id="alternate-phone"
                name="alternatePhone"
                type="tel"
                inputMode="tel"
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="city"
            >
              منطقة التوصيل
              <select
                className={fieldClass}
                id="city"
                name="city"
                value={city}
                onChange={(event) => setCity(event.currentTarget.value)}
                required
                disabled={settings.deliveryAreas.length === 0}
              >
                {settings.deliveryAreas.length === 0 ? (
                  <option value="">لا توجد مناطق متاحة</option>
                ) : (
                  settings.deliveryAreas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="address"
            >
              العنوان بالتفصيل
              <textarea
                className={`${fieldClass} min-h-[86px]`}
                id="address"
                name="address"
                minLength={8}
                maxLength={500}
                required
              />
            </label>

            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="notes"
            >
              ملاحظات الطلب (اختياري)
              <textarea
                className={`${fieldClass} min-h-[86px]`}
                id="notes"
                name="notes"
                maxLength={500}
              />
            </label>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className={labelClass}>موقع التوصيل (اختياري)</span>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand bg-white px-4 text-sm font-semibold text-brand transition-colors hover:bg-brand-light disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  type="button"
                  onClick={handleLocate}
                  disabled={isLocating}
                  aria-busy={isLocating}
                >
                  {isLocating
                    ? "جارٍ تحديد موقعك..."
                    : locationUrl
                      ? "إعادة تحديد الموقع 📍"
                      : "تحديد موقعي 📍"}
                </button>
                {locationUrl && (
                  <a
                    className="text-sm font-semibold text-brand underline"
                    href={locationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    افتح الموقع على الخريطة
                  </a>
                )}
              </div>

              {locationConfirmed && locationUrl && (
                <p
                  className="m-0 rounded-md bg-[#eef8f0] p-3 text-sm text-[#1f6b3a]"
                  role="status"
                >
                  تم تحديد موقعك بنجاح ✅ هنستخدمه لتسهيل التوصيل.
                </p>
              )}
              {locationError && (
                <p
                  className="m-0 rounded-md bg-[#fff1f1] p-3 text-sm text-[#9b2939]"
                  role="alert"
                >
                  {locationError}
                </p>
              )}
              <p className="m-0 text-[12px] leading-5 text-muted">
                تحديد الموقع اختياري، ويساعد المندوب يوصل لك أسرع. لو رفضت الإذن
                تقدر تكمل الطلب عادي.
              </p>
            </div>

            <fieldset className="m-0 border-0 p-0 sm:col-span-2">
              <legend className={`mb-2 ${labelClass}`}>طريقة الدفع</legend>
              <div className="grid gap-2">
                {settings.cashOnDeliveryEnabled && (
                  <label className="flex min-h-11 items-center gap-2 rounded-md border border-line p-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cash"
                      checked={paymentMethod === "cash"}
                      onChange={() => setPaymentMethod("cash")}
                    />
                    <span>الدفع عند الاستلام</span>
                  </label>
                )}

                {settings.instapayEnabled && (
                  <label className="flex min-h-11 items-center gap-2 rounded-md border border-line p-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="instapay"
                      checked={paymentMethod === "instapay"}
                      onChange={() => setPaymentMethod("instapay")}
                    />
                    <span>InstaPay</span>
                  </label>
                )}
              </div>
            </fieldset>

            {settings.instapayEnabled && paymentMethod === "instapay" && (
              <div className="sm:col-span-2">
                <p className="rounded-md bg-[#faf6f2] p-3 text-sm leading-6 text-[#493a34]">
                  حوّل على حساب InstaPay:{" "}
                  <b dir="ltr" className="inline-block">
                    {settings.instapayAccount}
                  </b>
                </p>
              </div>
            )}
          </div>

          {error && (
            <p
              className="mt-4 rounded-md bg-[#fff1f1] p-3 text-sm text-[#9b2939]"
              role="alert"
            >
              {error}
            </p>
          )}

          {!stockIsValid && (
            <p className="mt-4 text-[12px] text-[#8a5a1f]" role="status">
              الكمية المطلوبة غير متاحة اليوم، أو لم يُحدد مخزون اليوم بعد.
            </p>
          )}
          <button
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            type="submit"
            disabled={!canSubmit || isSubmitting}
          >
            {isSubmitting ? "جارٍ تأكيد الطلب..." : "تأكيد الطلب"}
          </button>
        </form>

        <aside className="rounded-[10px] border border-line bg-white p-4 sm:p-5">
          <h2 className="mb-4 mt-0 text-[17px] font-semibold">ملخص طلبك</h2>
          {!hasHydrated ? (
            <p className="text-sm text-muted">جارٍ استرجاع محتويات السلة...</p>
          ) : items.length === 0 ? (
            <div className="text-sm text-muted">
              <p>لا توجد منتجات في السلة.</p>
              <Link
                className="font-semibold text-brand hover:underline"
                href="/"
              >
                اختار الدونات اللي بتحبها
              </Link>
            </div>
          ) : (
            <>
              <ul className="m-0 list-none space-y-3 p-0">
                {items.map((item) => (
                  <li
                    className="flex justify-between gap-3 text-sm"
                    key={item.id}
                  >
                    <span>
                      {productName(item.name)} × {item.quantity}
                    </span>
                    <span className="shrink-0">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-sm">
                <span>المنتجات</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-sm">
                <span>التوصيل</span>
                <span>{city ? formatPrice(deliveryFee) : "—"}</span>
              </div>
              <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-base font-bold">
                <span>الإجمالي</span>
                <span>{formatPrice(total)}</span>
              </div>
            </>
          )}
          <Link
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-soft-surface px-5 font-semibold text-warm"
            href="/cart"
          >
            تعديل السلة
          </Link>
        </aside>
      </div>
    </main>
  );
}
