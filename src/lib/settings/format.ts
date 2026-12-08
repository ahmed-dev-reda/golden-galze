const arabicPriceFormatter = new Intl.NumberFormat("ar-EG-u-nu-latn", {
  maximumFractionDigits: 2,
});

const englishPriceFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** Arabic currency label with Latin (English) digits. */
export function formatPrice(value: number): string {
  return `${arabicPriceFormatter.format(value)} ج.م`;
}

/** English price used in admin notifications. */
export function formatPriceEn(value: number): string {
  return `EGP ${englishPriceFormatter.format(value)}`;
}
