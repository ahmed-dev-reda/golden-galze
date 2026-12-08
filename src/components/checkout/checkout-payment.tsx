"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent,
} from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { UploadCloud } from "lucide-react";

import type { StorefrontSettings } from "@/lib/settings/storefront-settings";
import { cn } from "@/lib/utils";
import {
  getPaymentProofFileError,
  PAYMENT_PROOF_ACCEPT,
  type CheckoutFormValues,
} from "@/lib/validations/checkout";
import { fieldErrorClass, labelClass } from "./checkout-fields";

/**
 * InstaPay doesn't offer a public link that pre-fills a mobile number, so the
 * account number opens the app instead. On Android we use the app's verified
 * package (from ipn.eg/.well-known/assetlinks.json); other devices fall back
 * to the official site URL.
 */
const INSTAPAY_WEB_URL = "https://ipn.eg/";
const INSTAPAY_ANDROID_URL =
  "intent://#Intent;package=com.egyptianbanks.instapay;S.browser_fallback_url=https%3A%2F%2Fipn.eg%2F;end";

type CheckoutPaymentProps = {
  settings: StorefrontSettings;
};

/** Payment method choice, InstaPay account link, and transfer-proof upload. */
export function CheckoutPayment({ settings }: CheckoutPaymentProps) {
  const {
    control,
    register,
    setValue,
    setError: setFieldError,
    clearErrors,
    formState: { errors },
  } = useFormContext<CheckoutFormValues>();
  const paymentMethod = useWatch({ control, name: "paymentMethod" });
  const paymentProof = useWatch({ control, name: "paymentProof" });
  const [instapayCopied, setInstapayCopied] = useState(false);
  const [paymentProofPreview, setPaymentProofPreview] = useState("");
  const paymentProofInputRef = useRef<HTMLInputElement>(null);
  const paymentProofPreviewUrlRef = useRef("");

  const instapayPaymentLink = settings.instapayPaymentLink;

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

  // Cash orders never upload or send an image, including after switching from
  // InstaPay back to cash.
  useEffect(() => {
    if (paymentMethod === "cash") {
      clearPaymentProof();
    }
  }, [paymentMethod, clearPaymentProof]);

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
  function handleInstapayCopy() {
    const instapayLink = instapayPaymentLink || INSTAPAY_WEB_URL;

    if (!navigator.clipboard) return;

    navigator.clipboard
      .writeText(instapayLink)
      .then(() => {
        setInstapayCopied(true);
        window.setTimeout(() => setInstapayCopied(false), 3000);
      })
      .catch(() => {});
  }

  return (
    <>
      <fieldset className="m-0 border-0 p-0 sm:col-span-2">
        <legend className={cn("mb-2", labelClass)}>طريقة الدفع</legend>
        <div className="grid gap-2">
          {settings.cashOnDeliveryEnabled && (
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-line p-2.5">
              <input type="radio" value="cash" {...register("paymentMethod")} />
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
          <p className={cn("m-0 mt-2", fieldErrorClass)} role="alert">
            {errors.paymentMethod.message}
          </p>
        )}
      </fieldset>

      {settings.instapayEnabled && paymentMethod === "instapay" && (
        <div className="sm:col-span-2">
          <p className="rounded-md bg-[#faf6f2] p-3 text-sm leading-6 text-[#493a34] font-medium">
            حوّل على حساب انستاباي{" "}
            <a
              href={instapayPaymentLink || INSTAPAY_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              onClick={instapayPaymentLink ? undefined : handleInstapayClick}
              className="inline-block font-bold text-brand underline decoration-brand/50 underline-offset-4 hover:decoration-brand text-[16px]"
              aria-label={`فتح إنستاباي للتحويل على الرقم ${settings.instapayAccount}`}
            >
              من هنا
            </a>
            <button
              type="button"
              onClick={handleInstapayCopy}
              className="mt-2 inline-block rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
            >
              {instapayCopied ? "تم نسخ الرابط" : "نسخ رابط انستاباي"}
            </button>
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
              errors.paymentProof ? "payment-proof-error" : "payment-proof-hint"
            }
          />

          {/* Upload Frame */}
          <button
            type="button"
            onClick={() => paymentProofInputRef.current?.click()}
            className={cn(
              "group relative flex min-h-[220px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-[#faf6f2] transition-all hover:border-brand hover:bg-brand-light/30",
              errors.paymentProof ? "border-[#9b2939]" : "border-[#d8c5b8]",
            )}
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
                  {(paymentProof.size / (1024 * 1024)).toFixed(2)} ميجابايت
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
    </>
  );
}
