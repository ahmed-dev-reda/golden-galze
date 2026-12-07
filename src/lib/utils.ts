export type ClassValue = string | false | null | undefined;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}

export function buildWhatsAppUrl(rawPhone: string): string | null {
  const phone = rawPhone.replace(/\D/g, "");
  if (!phone) return null;
  const base = `https://wa.me/+2${phone}`;
  return `${base}`;
}
