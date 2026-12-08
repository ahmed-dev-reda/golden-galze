/** Delivery address parts kept separate in the UI and stored as organized text. */

export type DeliveryAddressParts = {
  area: string;
  governorate: string;
  buildingName: string;
  apartment: string;
  floor: string;
  street: string;
  landmark: string;
};

export const ADDRESS_LIMITS = {
  area: 100,
  buildingName: 80,
  apartment: 20,
  floor: 20,
  street: 120,
  landmark: 100,
  combined: 500,
} as const;

/** Collapse whitespace so the stored address is always tidy. */
export function cleanAddressPart(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

/**
 * Builds the single `orders.address` value from the separated fields.
 * Empty optional parts are skipped so the result stays readable.
 */
export function formatDeliveryAddress(parts: DeliveryAddressParts): string {
  const area = cleanAddressPart(parts.area);
  const governorate = cleanAddressPart(parts.governorate);
  const buildingName = cleanAddressPart(parts.buildingName);
  const apartment = cleanAddressPart(parts.apartment);
  const floor = cleanAddressPart(parts.floor);
  const street = cleanAddressPart(parts.street);
  const landmark = cleanAddressPart(parts.landmark);

  return [
    area ? `المنطقة: ${area}` : "",
    governorate ? `المحافظة: ${governorate}` : "",
    street ? `الشارع: ${street}` : "",
    buildingName ? `اسم المبنى: ${buildingName}` : "",
    apartment ? `رقم الشقة: ${apartment}` : "",
    floor ? `الدور: ${floor}` : "",
    landmark ? `وصف العنوان: ${landmark}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
