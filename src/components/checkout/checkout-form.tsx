"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type MouseEvent } from "react";
import { createOrder } from "@/app/actions/orders";
import { ADDRESS_LIMITS, formatDeliveryAddress } from "@/lib/address";
import { formatPrice, productName } from "@/lib/format";
import {
  arabicWeekdayLabel,
  type PreorderDateOption,
} from "@/lib/preorder-dates";
import type { StorefrontSettings } from "@/lib/storefront-settings";
import { safeInstapayPaymentLink } from "@/lib/instapay";
import { selectCartSubtotal, useCartStore } from "@/store/cart-store";
import { LocationPicker } from "./location-picker";

type CheckoutFormProps = {
  settings: StorefrontSettings;
  todayDate: string;
  preorderDates: PreorderDateOption[];
};

const fieldClass =
  "min-h-[43px] w-full rounded-md border border-field-line bg-white px-3 py-2";
const labelClass = "text-[13px] font-semibold text-[#493a34]";
const confirmationStorageKey = "golden-glaze-last-order";

/**
 * InstaPay doesn't offer a public link that pre-fills a mobile number, so the
 * account number opens the app instead. On Android we use the app's verified
 * package (from ipn.eg/.well-known/assetlinks.json); other devices fall back
 * to the official site URL.
 */
const INSTAPAY_WEB_URL = "https://ipn.eg/";
const INSTAPAY_ANDROID_URL =
  "intent://#Intent;package=com.egyptianbanks.instapay;S.browser_fallback_url=https%3A%2F%2Fipn.eg%2F;end";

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

function mapsUrlFromCoordinates(
  latitude: number,
  longitude: number,
): string | null {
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
  const [locationCoords, setLocationCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [instapayCopied, setInstapayCopied] = useState(false);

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
  const instapayPaymentLink = safeInstapayPaymentLink(
    settings.instapayPaymentLink,
  );
  const canSubmit =
    settings.orderingEnabled &&
    hasPaymentMethod &&
    settings.deliveryAreas.length > 0 &&
    hasHydrated &&
    items.length > 0 &&
    stockIsValid;

  function handleInstapayClick(event: MouseEvent<HTMLAnchorElement>) {
    if (instapayPaymentLink) return;

    const account = settings.instapayAccount.trim();
    if (account && navigator.clipboard) {
      navigator.clipboard
        .writeText(account)
        .then(() => {
          setInstapayCopied(true);
          window.setTimeout(() => setInstapayCopied(false), 3000);
        })
        .catch(() => {});
    }

    if (/Android/i.test(navigator.userAgent)) {
      event.preventDefault();
      window.location.href = INSTAPAY_ANDROID_URL;
    }
  }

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
        setLocationCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        });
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

  function handleMapConfirm({ lat, lng }: { lat: number; lng: number }) {
    const url = mapsUrlFromCoordinates(lat, lng);
    if (!url) {
      setLocationError("تعذر قراءة الإحداثيات المختارة. جرّب مرة أخرى.");
      return;
    }
    setLocationError("");
    setLocationUrl(url);
    setLocationCoords({ lat, lng });
    setLocationConfirmed(true);
    setIsMapOpen(false);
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
    if (!locationUrl) {
      setError("حدد موقع التوصيل على الخريطة قبل تأكيد الطلب.");
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData(event.currentTarget);
      const readField = (name: string) => {
        const value = formData.get(name);
        return typeof value === "string"
          ? value.trim().replace(/\s+/g, " ")
          : "";
      };
      const street = readField("street");
      const streetLabel = readField("streetLabel");
      const buildingName = readField("buildingName");
      const apartment = readField("apartment");
      const floor = readField("floor");
      const landmark = readField("landmark");
      const fullAddress = formatDeliveryAddress({
        area: city,
        street,
        streetLabel,
        buildingName,
        apartment,
        floor,
        landmark,
      });
      const detailAddress = formatDeliveryAddress({
        area: "",
        street,
        streetLabel,
        buildingName,
        apartment,
        floor,
        landmark,
      });
      if (!street) {
        setError("اكتب اسم الشارع قبل تأكيد الطلب.");
        return;
      }
      if (!buildingName) {
        setError("اكتب اسم المبنى قبل تأكيد الطلب.");
        return;
      }
      if (!apartment) {
        setError("اكتب رقم الشقة قبل تأكيد الطلب.");
        return;
      }
      if (street.length < 2 || street.length > ADDRESS_LIMITS.street) {
        setError("اسم الشارع لازم يكون بين حرفين و120 حرفًا.");
        return;
      }
      if (buildingName.length > ADDRESS_LIMITS.buildingName) {
        setError("اسم المبنى لازم يكون 80 حرفًا أو أقل.");
        return;
      }
      if (apartment.length > ADDRESS_LIMITS.apartment) {
        setError("رقم الشقة لازم يكون 20 حرفًا أو أقل.");
        return;
      }
      if (floor.length > ADDRESS_LIMITS.floor) {
        setError("الدور لازم يكون 20 حرفًا أو أقل.");
        return;
      }
      if (streetLabel.length > ADDRESS_LIMITS.streetLabel) {
        setError("تسمية الشارع لازم تكون 80 حرفًا أو أقل.");
        return;
      }
      if (landmark.length > ADDRESS_LIMITS.landmark) {
        setError("العلامة المميزة لازم تكون 100 حرف أو أقل.");
        return;
      }
      if (fullAddress.length > ADDRESS_LIMITS.combined) {
        setError(
          "العنوان الإجمالي تجاوز 500 حرف. قصّر الشارع أو العلامة المميزة حتى يُحفظ كاملًا.",
        );
        return;
      }
      // Send the separated fields and the detail text. The server rebuilds the
      // final address and the RPC prepends the area from p_city.
      formData.set("street", street);
      formData.set("streetLabel", streetLabel);
      formData.set("buildingName", buildingName);
      formData.set("apartment", apartment);
      formData.set("floor", floor);
      formData.set("landmark", landmark);
      formData.set("address", detailAddress);
      formData.set("orderMode", mode);
      formData.set("deliveryDate", selectedDeliveryDate);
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

      const result = await createOrder(formData);
      if (!result.ok && !("orderCreated" in result)) {
        setError(result.message);
        return;
      }
      const completedOrder = result;

      const summary = {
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
        address: detailAddress,
        customerLocationUrl: locationUrl,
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
      };

      try {
        sessionStorage.setItem(confirmationStorageKey, JSON.stringify(summary));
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
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                    {option.displayLabel}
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
              المنطقة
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
              htmlFor="building-name"
            >
              اسم المبنى
              <input
                className={fieldClass}
                id="building-name"
                name="buildingName"
                maxLength={ADDRESS_LIMITS.buildingName}
                placeholder="مثال: عمارة النور"
                required
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="apartment"
            >
              رقم الشقة
              <input
                className={fieldClass}
                id="apartment"
                name="apartment"
                maxLength={ADDRESS_LIMITS.apartment}
                placeholder="مثال: 12"
                required
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="floor"
            >
              الدور (اختياري)
              <input
                className={fieldClass}
                id="floor"
                name="floor"
                maxLength={ADDRESS_LIMITS.floor}
                placeholder="مثال: الثالث"
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="street"
            >
              الشارع
              <input
                className={fieldClass}
                id="street"
                name="street"
                minLength={2}
                maxLength={ADDRESS_LIMITS.street}
                placeholder="مثال: شارع أحمد عرابي"
                required
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="landmark"
            >
              علامة مميزة (اختياري)
              <input
                className={fieldClass}
                id="landmark"
                name="landmark"
                maxLength={ADDRESS_LIMITS.landmark}
                placeholder="مثال: بجوار صيدلية العزبي"
              />
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="street-label"
            >
              تسمية الشارع (اختياري)
              <input
                className={fieldClass}
                id="street-label"
                name="streetLabel"
                maxLength={ADDRESS_LIMITS.streetLabel}
                placeholder="مثال: شارع السوق"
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
              <span className={labelClass}>موقع التوصيل (مطلوب)</span>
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
                <button
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand bg-white px-4 text-sm font-semibold text-brand transition-colors hover:bg-brand-light sm:w-auto"
                  type="button"
                  onClick={() => {
                    setLocationError("");
                    setIsMapOpen(true);
                  }}
                >
                  تحديد على الخريطة 🗺️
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
              {!locationUrl && (
                <p
                  className="m-0 rounded-md bg-[#fff6e8] p-3 text-sm text-[#72511f]"
                  role="status"
                >
                  لازم تحدد موقع التوصيل على الخريطة أو بزر «تحديد موقعي» قبل
                  تأكيد الطلب.
                </p>
              )}
              <p className="m-0 text-[12px] leading-5 text-muted">
                موقع التوصيل مطلوب عشان المندوب يوصلك بسرعة ودقة. تقدر تحدد
                موقعك تلقائيًا أو تختاره بنفسك على الخريطة.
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
                  <a
                    href={instapayPaymentLink || INSTAPAY_WEB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    onClick={
                      instapayPaymentLink ? undefined : handleInstapayClick
                    }
                    className="inline-block font-semibold text-brand underline decoration-brand/50 underline-offset-4 hover:decoration-brand"
                    aria-label={`فتح إنستاباي للتحويل على الرقم ${settings.instapayAccount}`}
                  >
                    {settings.instapayAccount}
                  </a>
                  <span
                    className="mt-1 block text-[12px] text-muted"
                    role="status"
                    aria-live="polite"
                  >
                    {instapayPaymentLink
                      ? "اضغط على الرقم لفتح إنستاباي وتحويل المبلغ على الحساب مباشرة."
                      : instapayCopied
                        ? "تم نسخ الرقم. الصقه في تطبيق إنستاباي."
                        : "اضغط على الرقم لفتح إنستاباي، وهيتم نسخه تلقائيًا للصقه في التطبيق."}
                  </span>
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

      {isMapOpen && (
        <LocationPicker
          initialLat={locationCoords?.lat}
          initialLng={locationCoords?.lng}
          onClose={() => setIsMapOpen(false)}
          onConfirm={handleMapConfirm}
        />
      )}
    </main>
  );
}
