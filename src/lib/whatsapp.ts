/**
 * Build a WhatsApp click-to-chat URL from the store's public settings.
 * Accepts Arabic numbers, +, spaces and separators; only digits are used.
 */
export function buildWhatsAppUrl(
  rawPhone: string,
  message?: string,
): string | null {
  const phone = rawPhone.replace(/\D/g, "");
  if (!phone) return null;
  const base = `https://wa.me/+2${phone}`;
  return message && message.trim()
    ? `${base}?text=${encodeURIComponent(message)}`
    : base;
}
