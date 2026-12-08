import { z } from "zod";

import { ADDRESS_LIMITS, formatDeliveryAddress } from "@/lib/settings/address";

export const PAYMENT_PROOF_ACCEPT =
  "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;

const PAYMENT_PROOF_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const PHONE_PATTERN = /^[+]?[0-9]{8,15}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAPS_URL_PATTERN =
  /^https:\/\/www\.google\.com\/maps\?q=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

export const CHECKOUT_MESSAGES = {
  nameRequired: "الاسم مطلوب.",
  nameLength: "الاسم لازم يكون بين حرفين و120 حرفًا.",
  phoneRequired: "رقم الموبايل مطلوب.",
  phoneInvalid: "أدخل رقم موبايل صحيح من 8 إلى 15 رقمًا.",
  alternatePhoneInvalid: "رقم الموبايل البديل غير صحيح.",
  cityRequired: "اختار المنطقة.",
  cityInvalid: "اختار منطقة توصيل متاحة.",
  cityLength: "اسم المنطقة لازم يكون 100 حرف أو أقل.",
  governorateRequired: "اختار المحافظة.",
  streetRequired: "اكتب اسم الشارع.",
  streetLength: "اسم الشارع لازم يكون بين حرفين و120 حرفًا.",
  buildingRequired: "اكتب اسم المبنى.",
  buildingLength: "اسم المبنى لازم يكون 80 حرفًا أو أقل.",
  apartmentRequired: "اكتب رقم الشقة.",
  apartmentLength: "رقم الشقة لازم يكون 20 حرفًا أو أقل.",
  floorRequired: "اكتب الدور.",
  floorLength: "الدور لازم يكون 20 حرفًا أو أقل.",
  landmarkRequired: "اكتب وصف العنوان بالتفصيل.",
  landmarkLength: "وصف العنوان لازم يكون 100 حرف أو أقل.",
  notesLength: "الملاحظات لازم تكون 500 حرف أو أقل.",
  paymentMethodInvalid: "اختار طريقة دفع صحيحة.",
  cashUnavailable: "الدفع عند الاستلام غير متاح حاليًا.",
  instapayUnavailable: "InstaPay غير متاح حاليًا.",
  deliveryDateInvalid: "تاريخ الاستلام المختار غير صالح.",
  locationRequired: "حدد موقع التوصيل على الخريطة قبل تأكيد الطلب.",
  locationInvalid: "رابط الموقع غير صالح. أعد تحديد موقعك وحاول مرة أخرى.",
  paymentProofMissing: "ارفع صورة إثبات التحويل عشان نقدر نأكد طلب InstaPay.",
  paymentProofType: "صورة إثبات التحويل لازم تكون JPG أو PNG أو WEBP.",
  paymentProofSize: "حجم صورة إثبات التحويل لازم يكون 5 ميجابايت أو أقل.",
  addressCombinedLength:
    "العنوان الإجمالي تجاوز 500 حرف. قصّر الشارع أو العلامة المميزة حتى يُحفظ كاملًا.",
} as const;

/** Mirrors the server-side phone normalization in `actions/orders.ts`. */
export function normalizePhone(value: string): string {
  return value
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - (digit >= "۰" ? 1776 : 1632)),
    )
    .replace(/[\s()-]/g, "");
}

export function getPaymentProofFileError(file: File | null): string | null {
  if (!file) return null;
  if (file.size === 0) return CHECKOUT_MESSAGES.paymentProofMissing;
  if (!PAYMENT_PROOF_TYPES.has(file.type)) {
    return CHECKOUT_MESSAGES.paymentProofType;
  }
  if (file.size > MAX_PAYMENT_PROOF_BYTES) {
    return CHECKOUT_MESSAGES.paymentProofSize;
  }
  return null;
}

export function isValidCustomerLocationUrl(value: string): boolean {
  const match = MAPS_URL_PATTERN.exec(value);
  if (!match) return false;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).optional();

const fileSchema = z
  .custom<File>(
    (value) => typeof File !== "undefined" && value instanceof File,
    { message: CHECKOUT_MESSAGES.paymentProofMissing },
  )
  .nullable();

/**
 * Base checkout schema. It is UI-independent and contains all field-level
 * rules. Use `createCheckoutSchema` with the current store settings for the
 * settings-dependent rules (payment methods, delivery areas and dates).
 */
export const checkoutSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.nameRequired)
    .min(2, CHECKOUT_MESSAGES.nameLength)
    .max(120, CHECKOUT_MESSAGES.nameLength),
  phone: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.phoneRequired)
    .refine(
      (value) => PHONE_PATTERN.test(normalizePhone(value)),
      CHECKOUT_MESSAGES.phoneInvalid,
    ),
  alternatePhone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || PHONE_PATTERN.test(normalizePhone(value)),
      CHECKOUT_MESSAGES.alternatePhoneInvalid,
    )
    .optional(),
  governorate: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.governorateRequired),
  city: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.cityRequired)
    .max(ADDRESS_LIMITS.area, CHECKOUT_MESSAGES.cityLength),
  street: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.streetRequired)
    .min(2, CHECKOUT_MESSAGES.streetLength)
    .max(ADDRESS_LIMITS.street, CHECKOUT_MESSAGES.streetLength),
  buildingName: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.buildingRequired)
    .max(ADDRESS_LIMITS.buildingName, CHECKOUT_MESSAGES.buildingLength),
  apartment: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.apartmentRequired)
    .max(ADDRESS_LIMITS.apartment, CHECKOUT_MESSAGES.apartmentLength),
  floor: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.floorRequired)
    .max(ADDRESS_LIMITS.floor, CHECKOUT_MESSAGES.floorLength),
  landmark: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.landmarkRequired)
    .max(ADDRESS_LIMITS.landmark, CHECKOUT_MESSAGES.landmarkLength),
  notes: optionalText(500, CHECKOUT_MESSAGES.notesLength),
  paymentMethod: z.enum(["cash", "instapay"], {
    message: CHECKOUT_MESSAGES.paymentMethodInvalid,
  }),
  customerLocationUrl: z
    .string()
    .trim()
    .min(1, CHECKOUT_MESSAGES.locationRequired)
    .refine(isValidCustomerLocationUrl, CHECKOUT_MESSAGES.locationInvalid),
  deliveryDate: z
    .string()
    .trim()
    .regex(DATE_PATTERN, CHECKOUT_MESSAGES.deliveryDateInvalid),
  paymentProof: fileSchema,
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export type CheckoutSchemaOptions = {
  instapayEnabled: boolean;
  cashOnDeliveryEnabled: boolean;
  deliveryAreas: readonly string[];
  allowedDeliveryDates: readonly string[];
};

/**
 * Adds the rules that depend on the storefront settings. Keeping these outside
 * the base schema lets the form type stay `z.infer<typeof checkoutSchema>`.
 */
export function createCheckoutSchema(options: CheckoutSchemaOptions) {
  return checkoutSchema.superRefine((values, ctx) => {
    if (
      options.deliveryAreas.length > 0 &&
      !options.deliveryAreas.includes(values.city)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["city"],
        message: CHECKOUT_MESSAGES.cityInvalid,
      });
    }

    if (!options.allowedDeliveryDates.includes(values.deliveryDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["deliveryDate"],
        message: CHECKOUT_MESSAGES.deliveryDateInvalid,
      });
    }

    if (values.paymentMethod === "cash" && !options.cashOnDeliveryEnabled) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentMethod"],
        message: CHECKOUT_MESSAGES.cashUnavailable,
      });
    }

    if (values.paymentMethod === "instapay") {
      if (!options.instapayEnabled) {
        ctx.addIssue({
          code: "custom",
          path: ["paymentMethod"],
          message: CHECKOUT_MESSAGES.instapayUnavailable,
        });
      } else if (!values.paymentProof) {
        ctx.addIssue({
          code: "custom",
          path: ["paymentProof"],
          message: CHECKOUT_MESSAGES.paymentProofMissing,
        });
      } else {
        const fileError = getPaymentProofFileError(values.paymentProof);
        if (fileError) {
          ctx.addIssue({
            code: "custom",
            path: ["paymentProof"],
            message: fileError,
          });
        }
      }
    }

    const combinedAddress = formatDeliveryAddress({
      area: values.city,
      governorate: values.governorate,
      street: values.street,
      buildingName: values.buildingName,
      apartment: values.apartment,
      floor: values.floor,
      landmark: values.landmark,
    });
    if (combinedAddress.length > ADDRESS_LIMITS.combined) {
      ctx.addIssue({
        code: "custom",
        path: ["street"],
        message: CHECKOUT_MESSAGES.addressCombinedLength,
      });
    }
  });
}
