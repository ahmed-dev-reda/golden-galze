"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { ADDRESS_LIMITS } from "@/lib/settings/address";
import type { DeliveryGovernorateOption } from "@/lib/delivery-areas";
import { cn } from "@/lib/utils";
import type { CheckoutFormValues } from "@/lib/validations/checkout";

export const fieldClass =
  "min-h-[43px] w-full rounded-md border border-field-line bg-white px-3 py-2";
export const labelClass = "text-[13px] font-semibold text-[#493a34]";
export const fieldErrorClass = "text-[12px] font-normal text-[#9b2939]";

const labelWithFieldClass = cn("flex flex-col gap-1.5", labelClass);
const wideLabelWithFieldClass = cn(
  "flex flex-col gap-1.5 sm:col-span-2",
  labelClass,
);

/** Customer details shown in the "بياناتي" section. */
export function CheckoutPersonalFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<CheckoutFormValues>();

  return (
    <>
      <label className={labelWithFieldClass} htmlFor="name">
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
      <label className={labelWithFieldClass} htmlFor="phone">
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
      <label className={labelWithFieldClass} htmlFor="alternate-phone">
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
    </>
  );
}

type CheckoutAddressFieldsProps = {
  deliveryGovernorates: DeliveryGovernorateOption[];
};

/** Delivery-address fields shown in the "مكان التوصيل" section. */
export function CheckoutAddressFields({
  deliveryGovernorates,
}: CheckoutAddressFieldsProps) {
  const {
    control,
    register,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<CheckoutFormValues>();
  const selectedGovernorate = useWatch({ control, name: "governorate" });
  const selectedAreas =
    deliveryGovernorates.find(
      (governorate) => governorate.name === selectedGovernorate,
    )?.areas ??
    deliveryGovernorates[0]?.areas ??
    [];

  return (
    <>
      <label className={labelWithFieldClass} htmlFor="governorate">
        المحافظة
        <Controller
          control={control}
          name="governorate"
          render={({ field }) => (
            <select
              {...field}
              className={fieldClass}
              id="governorate"
              disabled={deliveryGovernorates.length === 0}
              aria-invalid={Boolean(errors.governorate)}
              aria-describedby={
                errors.governorate ? "governorate-error" : undefined
              }
              onChange={(event) => {
                field.onChange(event);
                const nextGovernorate = deliveryGovernorates.find(
                  (governorate) => governorate.name === event.target.value,
                );
                setValue("city", nextGovernorate?.areas[0]?.key ?? "", {
                  shouldDirty: true,
                  shouldValidate: false,
                });
                clearErrors("city");
              }}
            >
              {deliveryGovernorates.length === 0 ? (
                <option value="">لا توجد محافظات متاحة</option>
              ) : (
                deliveryGovernorates.map((governorate) => (
                  <option key={governorate.name} value={governorate.name}>
                    {governorate.name}
                  </option>
                ))
              )}
            </select>
          )}
        />
        {errors.governorate && (
          <span id="governorate-error" className={fieldErrorClass} role="alert">
            {errors.governorate.message}
          </span>
        )}
      </label>
      <label className={labelWithFieldClass} htmlFor="city">
        المنطقة
        <Controller
          control={control}
          name="city"
          render={({ field }) => (
            <select
              {...field}
              className={fieldClass}
              id="city"
              disabled={selectedAreas.length === 0}
              aria-invalid={Boolean(errors.city)}
              aria-describedby={errors.city ? "city-error" : undefined}
            >
              {selectedAreas.length === 0 ? (
                <option value="">لا توجد مناطق متاحة</option>
              ) : (
                selectedAreas.map((area) => (
                  <option key={area.key} value={area.key}>
                    {area.name}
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
      <label className={wideLabelWithFieldClass} htmlFor="building-name">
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
      <label className={labelWithFieldClass} htmlFor="apartment">
        رقم الشقة
        <input
          className={fieldClass}
          id="apartment"
          maxLength={ADDRESS_LIMITS.apartment}
          placeholder="مثال: 12"
          {...register("apartment")}
          aria-invalid={Boolean(errors.apartment)}
          aria-describedby={errors.apartment ? "apartment-error" : undefined}
        />
        {errors.apartment && (
          <span id="apartment-error" className={fieldErrorClass} role="alert">
            {errors.apartment.message}
          </span>
        )}
      </label>
      <label className={labelWithFieldClass} htmlFor="floor">
        الدور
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
      <label className={wideLabelWithFieldClass} htmlFor="street">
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
      <label className={wideLabelWithFieldClass} htmlFor="landmark">
        وصف العنوان بالتفصيل
        <textarea
          className={cn(fieldClass, "min-h-[86px]")}
          id="landmark"
          maxLength={ADDRESS_LIMITS.landmark}
          placeholder="مثال : شارع أحمد عرابي متفرع من شارع مصطفى كامل بجوار مكتبة المصري"
          {...register("landmark")}
          aria-invalid={Boolean(errors.landmark)}
          aria-describedby={errors.landmark ? "landmark-error" : undefined}
        />
        {errors.landmark && (
          <span id="landmark-error" className={fieldErrorClass} role="alert">
            {errors.landmark.message}
          </span>
        )}
      </label>

      <label className={wideLabelWithFieldClass} htmlFor="notes">
        ملاحظات الطلب (اختياري)
        <textarea
          className={cn(fieldClass, "min-h-[86px]")}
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
    </>
  );
}
