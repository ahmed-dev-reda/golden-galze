"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type BaseSyntheticEvent,
  type ChangeEvent,
  type MouseEvent,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { createOrder } from "@/app/actions/orders";
import { ADDRESS_LIMITS, cleanAddressPart, formatDeliveryAddress } from "@/lib/settings/address";
import { formatPrice, productName } from "@/lib/settings/format";
import {
  arabicWeekdayLabel,
  type PreorderDateOption,
} from "@/lib/order/preorder-dates";
import type { StorefrontSettings } from "@/lib/settings/storefront-settings";
import { safeInstapayPaymentLink } from "@/lib/settings/instapay";
import {
  createCheckoutSchema,
  getPaymentProofFileError,
  PAYMENT_PROOF_ACCEPT,
  type CheckoutFormValues,
} from "@/lib/validations/checkout";
import { selectCartSubtotal, useCartStore } from "@/store/cart-store";
import { LocationPicker } from "./location-picker";
import { UploadCloud } from "lucide-react";

type CheckoutFormProps = {
  settings: StorefrontSettings;
  todayDate: string;
  preorderDates: PreorderDateOption[];
};

const fieldClass =
  "min-h-[43px] w-full rounded-md border border-field-line bg-white px-3 py-2";
const labelClass = "text-[13px] font-semibold text-[#493a34]";
const fieldErrorClass = "text-[12px] font-normal text-[#9b2939]";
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [locationCoords, setLocationCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [instapayCopied, setInstapayCopied] = useState(false);
  const [paymentProofPreview, setPaymentProofPreview] = useState("");
  const paymentProofInputRef = useRef<HTMLInputElement>(null);
  const paymentProofPreviewUrlRef = useRef("");
  // A ref protects against a double submit before React re-renders the button.
  const submitLockRef = useRef(false);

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

  const {
    control,
    register,
    handleSubmit: handleFormSubmit,
    setValue,
    setError: setFieldError,
    clearErrors,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(validationSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      phone: "",
      alternatePhone: "",
      city: settings.deliveryAreas[0] ?? "",
      street: "",
      streetLabel: "",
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

  const paymentMethod = useWatch({ control, name: "paymentMethod" });
  const city = useWatch({ control, name: "city" });
  const customerLocationUrl = useWatch({
    control,
    name: "customerLocationUrl",
  });
  const paymentProof = useWatch({ control, name: "paymentProof" });

  const setPaymentProofPreviewFile = useCallback((file: File | null) => {
    if (paymentProofPreviewUrlRef.current) {
      URL.revokeObjectURL(paymentProofPreviewUrlRef.current);
      paymentProofPreviewUrlRef.current = "";
    }
    if (file) {
      paymentProofPreviewUrlRef.current = URL.createObjectURL(file);
    }
    setPaymentProofPreview(paymentProofPreviewUrlRef.current);
  }, []);

  const clearPaymentProof = useCallback(() => {
    setValue("paymentProof", null, {
      shouldValidate: false,
      shouldDirty: false,
    });
    clearErrors("paymentProof");
    setPaymentProofPreviewFile(null);
    if (paymentProofInputRef.current) {
      paymentProofInputRef.current.value = "";
    }
  }, [clearErrors, setPaymentProofPreviewFile, setValue]);

  useEffect(() => {
    return () => {
      if (paymentProofPreviewUrlRef.current) {
        URL.revokeObjectURL(paymentProofPreviewUrlRef.current);
      }
    };
  }, []);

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

  // Cash orders never upload or send an image, including after switching from
  // InstaPay back to cash.
  useEffect(() => {
    if (paymentMethod === "cash") {
      clearPaymentProof();
    }
  }, [paymentMethod, clearPaymentProof]);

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
    clearErrors("customerLocationUrl");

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
        setValue("customerLocationUrl", url, {
          shouldValidate: true,
          shouldDirty: true,
        });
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
    setValue("customerLocationUrl", url, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setLocationCoords({ lat, lng });
    setLocationConfirmed(true);
    setIsMapOpen(false);
  }

  function handlePaymentProofChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;

    if (!file) {
      clearPaymentProof();
      return;
    }

    const fileError = getPaymentProofFileError(file);
    if (fileError) {
      setPaymentProofPreviewFile(null);
      setValue("paymentProof", null, {
        shouldValidate: false,
        shouldDirty: false,
      });
      setFieldError("paymentProof", { type: "manual", message: fileError });
      event.currentTarget.value = "";
      return;
    }

    setPaymentProofPreviewFile(file);
    setValue("paymentProof", file, {
      shouldValidate: true,
      shouldDirty: true,
    });
    clearErrors("paymentProof");
  }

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
      const streetLabel = cleanAddressPart(values.streetLabel);
      const buildingName = cleanAddressPart(values.buildingName);
      const apartment = cleanAddressPart(values.apartment);
      const floor = cleanAddressPart(values.floor);
      const landmark = cleanAddressPart(values.landmark);
      const cityValue = values.city.trim();
      const detailAddress = formatDeliveryAddress({
        area: "",
        street,
        streetLabel,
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
      formData.set("street", street);
      formData.set("streetLabel", streetLabel);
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
      } catch (storageError) {
        console.error(
          "Unable to save the order confirmation summary.",
          storageError,
        );
      }

      clearCart();
      orderSucceeded = true;
      router.push(
        `/order-confirmation?orderId=${encodeURIComponent(completedOrder.orderId)}&orderNumber=${encodeURIComponent(completedOrder.orderNumber)}`,
      );
    } catch (error) {
      console.error("Checkout submission failed.", error);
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
          onSubmit={(event) => {
            void handleFormSubmit(onSubmit)(event);
          }}
          noValidate
        >
          <input type="hidden" name="orderMode" value={mode} />
          <input type="hidden" {...register("deliveryDate")} />
          <input type="hidden" {...register("customerLocationUrl")} />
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
                    onClick={() => {
                      setPreorderDate(option.value);
                      clearErrors("deliveryDate");
                    }}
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
                autoComplete="name"
                maxLength={120}
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              {errors.name && (
                <span id="name-error" className={fieldErrorClass} role="alert">
                  {errors.name.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="phone"
            >
              رقم الموبايل
              <input
                className={fieldClass}
                id="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                {...register("phone")}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "phone-error" : undefined}
              />
              {errors.phone && (
                <span id="phone-error" className={fieldErrorClass} role="alert">
                  {errors.phone.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="alternate-phone"
            >
              رقم موبايل بديل (اختياري)
              <input
                className={fieldClass}
                id="alternate-phone"
                type="tel"
                inputMode="tel"
                {...register("alternatePhone")}
                aria-invalid={Boolean(errors.alternatePhone)}
                aria-describedby={
                  errors.alternatePhone ? "alternate-phone-error" : undefined
                }
              />
              {errors.alternatePhone && (
                <span
                  id="alternate-phone-error"
                  className={fieldErrorClass}
                  role="alert"
                >
                  {errors.alternatePhone.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="city"
            >
              المنطقة
              <Controller
                control={control}
                name="city"
                render={({ field }) => (
                  <select
                    {...field}
                    className={fieldClass}
                    id="city"
                    disabled={settings.deliveryAreas.length === 0}
                    aria-invalid={Boolean(errors.city)}
                    aria-describedby={errors.city ? "city-error" : undefined}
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
                )}
              />
              {errors.city && (
                <span id="city-error" className={fieldErrorClass} role="alert">
                  {errors.city.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="building-name"
            >
              اسم المبنى
              <input
                className={fieldClass}
                id="building-name"
                maxLength={ADDRESS_LIMITS.buildingName}
                placeholder="مثال: عمارة النور"
                {...register("buildingName")}
                aria-invalid={Boolean(errors.buildingName)}
                aria-describedby={
                  errors.buildingName ? "building-name-error" : undefined
                }
              />
              {errors.buildingName && (
                <span
                  id="building-name-error"
                  className={fieldErrorClass}
                  role="alert"
                >
                  {errors.buildingName.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="apartment"
            >
              رقم الشقة
              <input
                className={fieldClass}
                id="apartment"
                maxLength={ADDRESS_LIMITS.apartment}
                placeholder="مثال: 12"
                {...register("apartment")}
                aria-invalid={Boolean(errors.apartment)}
                aria-describedby={
                  errors.apartment ? "apartment-error" : undefined
                }
              />
              {errors.apartment && (
                <span
                  id="apartment-error"
                  className={fieldErrorClass}
                  role="alert"
                >
                  {errors.apartment.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 ${labelClass}`}
              htmlFor="floor"
            >
              الدور (اختياري)
              <input
                className={fieldClass}
                id="floor"
                maxLength={ADDRESS_LIMITS.floor}
                placeholder="مثال: الثالث"
                {...register("floor")}
                aria-invalid={Boolean(errors.floor)}
                aria-describedby={errors.floor ? "floor-error" : undefined}
              />
              {errors.floor && (
                <span id="floor-error" className={fieldErrorClass} role="alert">
                  {errors.floor.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="street"
            >
              الشارع
              <input
                className={fieldClass}
                id="street"
                maxLength={ADDRESS_LIMITS.street}
                placeholder="مثال: شارع أحمد عرابي"
                {...register("street")}
                aria-invalid={Boolean(errors.street)}
                aria-describedby={errors.street ? "street-error" : undefined}
              />
              {errors.street && (
                <span id="street-error" className={fieldErrorClass} role="alert">
                  {errors.street.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="landmark"
            >
              علامة مميزة (اختياري)
              <input
                className={fieldClass}
                id="landmark"
                maxLength={ADDRESS_LIMITS.landmark}
                placeholder="مثال: بجوار صيدلية العزبي"
                {...register("landmark")}
                aria-invalid={Boolean(errors.landmark)}
                aria-describedby={
                  errors.landmark ? "landmark-error" : undefined
                }
              />
              {errors.landmark && (
                <span
                  id="landmark-error"
                  className={fieldErrorClass}
                  role="alert"
                >
                  {errors.landmark.message}
                </span>
              )}
            </label>
            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="street-label"
            >
              تسمية الشارع (اختياري)
              <input
                className={fieldClass}
                id="street-label"
                maxLength={ADDRESS_LIMITS.streetLabel}
                placeholder="مثال: شارع السوق"
                {...register("streetLabel")}
                aria-invalid={Boolean(errors.streetLabel)}
                aria-describedby={
                  errors.streetLabel ? "street-label-error" : undefined
                }
              />
              {errors.streetLabel && (
                <span
                  id="street-label-error"
                  className={fieldErrorClass}
                  role="alert"
                >
                  {errors.streetLabel.message}
                </span>
              )}
            </label>

            <label
              className={`flex flex-col gap-1.5 sm:col-span-2 ${labelClass}`}
              htmlFor="notes"
            >
              ملاحظات الطلب (اختياري)
              <textarea
                className={`${fieldClass} min-h-[86px]`}
                id="notes"
                maxLength={500}
                {...register("notes")}
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={errors.notes ? "notes-error" : undefined}
              />
              {errors.notes && (
                <span id="notes-error" className={fieldErrorClass} role="alert">
                  {errors.notes.message}
                </span>
              )}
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
                    : customerLocationUrl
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
                {customerLocationUrl && (
                  <a
                    className="text-sm font-semibold text-brand underline"
                    href={customerLocationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    افتح الموقع على الخريطة
                  </a>
                )}
              </div>

              {locationConfirmed && customerLocationUrl && (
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
              {errors.customerLocationUrl && (
                <p
                  className="m-0 rounded-md bg-[#fff1f1] p-3 text-sm text-[#9b2939]"
                  role="alert"
                >
                  {errors.customerLocationUrl.message}
                </p>
              )}
              {!customerLocationUrl && !errors.customerLocationUrl && (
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
                      value="cash"
                      {...register("paymentMethod")}
                    />
                    <span>الدفع عند الاستلام</span>
                  </label>
                )}

                {settings.instapayEnabled && (
                  <label className="flex min-h-11 items-center gap-2 rounded-md border border-line p-2.5">
                    <input
                      type="radio"
                      value="instapay"
                      {...register("paymentMethod")}
                    />
                    <span>InstaPay</span>
                  </label>
                )}
              </div>
              {errors.paymentMethod && (
                <p className={`m-0 mt-2 ${fieldErrorClass}`} role="alert">
                  {errors.paymentMethod.message}
                </p>
              )}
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
                        : "او دوس على الرقم عشان تفتح انستاباي"}
                  </span>
                </p>
              </div>
            )}

            {settings.instapayEnabled && paymentMethod === "instapay" && (
              <div className="flex flex-col gap-2 sm:col-span-2">
                <label className={labelClass} htmlFor="payment-proof">
                  صورة إثبات التحويل (مطلوبة)
                </label>

                {/* Hidden File Input */}
                <input
                  ref={paymentProofInputRef}
                  className="sr-only"
                  id="payment-proof"
                  name="paymentProof"
                  type="file"
                  accept={PAYMENT_PROOF_ACCEPT}
                  onChange={handlePaymentProofChange}
                  aria-required="true"
                  aria-invalid={Boolean(errors.paymentProof)}
                  aria-describedby={
                    errors.paymentProof
                      ? "payment-proof-error"
                      : "payment-proof-hint"
                  }
                />

                <p
                  className="m-0 text-[12px] leading-5 text-muted"
                  id="payment-proof-hint"
                >
                  ارفع صورة إثبات التحويل (JPG أو PNG أو WEBP، بحد أقصى 5
                  ميجابايت).
                </p>

                {/* Upload Frame */}
                <button
                  type="button"
                  onClick={() => paymentProofInputRef.current?.click()}
                  className={`group relative flex min-h-[220px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-[#faf6f2] transition-all hover:border-brand hover:bg-brand-light/30 ${
                    errors.paymentProof
                      ? "border-[#9b2939]"
                      : "border-[#d8c5b8]"
                  }`}
                  aria-label={
                    paymentProof
                      ? "تغيير صورة إثبات التحويل"
                      : "رفع صورة إثبات التحويل"
                  }
                >
                  {paymentProof && paymentProofPreview ? (
                    <>
                      {/* Image Preview */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={paymentProofPreview}
                        alt="معاينة صورة إثبات التحويل"
                        className="max-h-[320px] w-full object-contain p-3"
                      />

                      {/* Change Image Overlay */}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/40">
                        <span className="rounded-lg bg-white/90 px-4 py-2 text-sm font-semibold text-brand opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                          تغيير الصورة
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Upload Icon */}
                      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-brand">
                        <UploadCloud />
                      </div>

                      <p className="mb-1 text-sm font-bold text-brand">
                        اضغط لرفع صورة إثبات التحويل
                      </p>
                    </>
                  )}
                </button>

                {/* File Information */}
                {paymentProof && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold" dir="auto">
                        {paymentProof.name}
                      </p>
                      <p className="text-xs text-muted">
                        {(paymentProof.size / (1024 * 1024)).toFixed(2)}{" "}
                        ميجابايت
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={clearPaymentProof}
                      className="shrink-0 rounded-lg border border-[#e5c8c8] px-3 py-2 text-sm font-semibold text-[#9b2939] transition-colors hover:bg-[#fff1f1]"
                    >
                      إزالة الصورة
                    </button>
                  </div>
                )}

                {/* Validation Error */}
                {errors.paymentProof && (
                  <p
                    id="payment-proof-error"
                    className="m-0 rounded-md bg-[#fff1f1] p-3 text-sm text-[#9b2939]"
                    role="alert"
                  >
                    {errors.paymentProof.message}
                  </p>
                )}
              </div>
            )}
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
