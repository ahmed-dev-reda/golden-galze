/** Delivery address parts kept separate in the UI and stored as organized text. */

export type DeliveryAddressParts = {
  area: string;
  street: string;
  building: string;
  landmark: string;
};

export const ADDRESS_LIMITS = {
  area: 100,
  street: 120,
  building: 40,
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
  const street = cleanAddressPart(parts.street);
  const building = cleanAddressPart(parts.building);
  const landmark = cleanAddressPart(parts.landmark);

  return [
    area ? `المنطقة: ${area}` : "",
    street ? `الشارع: ${street}` : "",
    building ? `العمارة: ${building}` : "",
    landmark ? `علامة مميزة: ${landmark}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
