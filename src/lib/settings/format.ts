export function formatPrice(value: number): string {
  return `${new Intl.NumberFormat("ar-EG", {
    maximumFractionDigits: 2,
  }).format(value)} ج.م`;
}
