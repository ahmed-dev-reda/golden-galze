"use client";

import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import type { CheckoutFormValues } from "@/lib/validations/checkout";
import { LocationPicker } from "./location-picker";
import { labelClass } from "./checkout-fields";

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

/** Delivery location section: browser geolocation plus a manual map picker. */
export function CheckoutLocation() {
  const {
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<CheckoutFormValues>();
  const customerLocationUrl = useWatch({
    control,
    name: "customerLocationUrl",
  });
  const [locationCoords, setLocationCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(false);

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

  return (
    <>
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
            لازم تحدد موقع التوصيل على الخريطة أو بزر «تحديد موقعي» قبل تأكيد
            الطلب.
          </p>
        )}
        <p className="m-0 text-[12px] leading-5 text-muted">
          موقع التوصيل مطلوب عشان المندوب يوصلك بسرعة ودقة. تقدر تحدد موقعك
          تلقائيًا أو تختاره بنفسك على الخريطة.
        </p>
      </div>

      {isMapOpen && (
        <LocationPicker
          initialLat={locationCoords?.lat}
          initialLng={locationCoords?.lng}
          onClose={() => setIsMapOpen(false)}
          onConfirm={handleMapConfirm}
        />
      )}
    </>
  );
}
