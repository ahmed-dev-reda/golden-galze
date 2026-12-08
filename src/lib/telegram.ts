import { formatPriceEn } from "@/lib/settings/format";

/**
 * Minimal Telegram Bot API client used for admin order notifications.
 *
 * Server-only: it reads `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` from the
 * environment. Never import this from a Client Component and never prefix the
 * variables with `NEXT_PUBLIC_`.
 */

const TELEGRAM_API_BASE = "https://api.telegram.org";
const REQUEST_TIMEOUT_MS = 8000;
// Telegram rejects photo captions longer than 1024 characters.
const MAX_PHOTO_CAPTION_LENGTH = 1024;

export type TelegramOrderItem = {
  name: string;
  quantity: number;
};

export type TelegramOrderNotification = {
  orderNumber: string;
  customerName: string;
  phone: string;
  alternatePhone?: string;
  city: string;
  address: string;
  items: TelegramOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  deliveryDate: string;
  locationUrl?: string | null;
};

/**
 * Temporary in-memory payment proof. It is read from the request, forwarded to
 * Telegram and then discarded; it is never written to storage or the database.
 */
export type TelegramPaymentProof = {
  data: ArrayBuffer;
  mimeType: string;
  fileName: string;
};

/** Escapes every value that Telegram HTML mode would otherwise interpret. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Collapses customer text to a single line so it cannot break the layout. */
function inline(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function paymentLabel(method: string): string {
  if (method === "cash") return "Cash on delivery";
  if (method === "instapay") return "InstaPay";
  return method;
}

/** "2026-12-09" -> "Wed, 9 Dec 2026"; anything else is kept as-is. */
function deliveryDateLabel(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return inline(value);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function buildTelegramOrderMessage(
  order: TelegramOrderNotification,
): string {
  const lines: string[] = [
    "🍩 <b>New order</b>",
    `🧾 Order number: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
    `👤 Name: ${escapeHtml(inline(order.customerName))}`,
    `📞 Phone: ${escapeHtml(inline(order.phone))}`,
  ];

  const alternatePhone = order.alternatePhone
    ? inline(order.alternatePhone)
    : "";
  if (alternatePhone) {
    lines.push(`📞 Alternate phone: ${escapeHtml(alternatePhone)}`);
  }

  lines.push(`📍 Area: ${escapeHtml(inline(order.city))}`);
  if (order.address.trim()) {
    lines.push(`🏠 Address: ${escapeHtml(order.address.trim())}`);
  }
  if (order.locationUrl?.trim()) {
    const url = escapeHtml(order.locationUrl.trim());
    lines.push(`🗺️ ${url}`);
  }

  lines.push("", "🍩 <b>Items:</b>");
  for (const item of order.items) {
    lines.push(
      `• ${item.quantity} × ${escapeHtml(inline(item.name) || "Item")}`,
    );
  }

  lines.push(
    "",
    `💰 Subtotal: ${formatPriceEn(order.subtotal)}`,
    `🛵 Delivery: ${formatPriceEn(order.deliveryFee)}`,
    `✅ Total: <b>${formatPriceEn(order.total)}</b>`,
    `💳 Payment method: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
    `📅 Delivery date: ${escapeHtml(deliveryDateLabel(order.deliveryDate))}`,
  );

  return lines.join("\n");
}

function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/**
 * Builds the caption used with `sendPhoto`. The full order message is used when
 * it fits Telegram's 1024-character caption limit; otherwise a compact version
 * keeps every required field while shortening the address and the item list.
 */
export function buildTelegramPhotoCaption(
  order: TelegramOrderNotification,
): string {
  const fullMessage = buildTelegramOrderMessage(order);
  if (fullMessage.length <= MAX_PHOTO_CAPTION_LENGTH) {
    return fullMessage;
  }

  const address = inline(order.address);
  const locationUrl = order.locationUrl?.trim() ?? "";
  const items = order.items
    .map((item) => `${item.quantity}× ${inline(item.name) || "Item"}`)
    .join(", ");

  let addressLimit = 180;
  let itemsLimit = 320;

  for (;;) {
    const lines = [
      "🍩 <b>New order</b>",
      `🧾 رقم الطلب: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
      `👤 الاسم: ${escapeHtml(inline(order.customerName))}`,
      `📞 رقم التليفون: ${escapeHtml(inline(order.phone))}`,
      `📍 المنطقة: ${escapeHtml(inline(order.city))}`,
    ];
    if (address) {
      lines.push(`🏠 العنوان: ${escapeHtml(truncate(address, addressLimit))}`);
    }
    if (locationUrl) {
      lines.push(`🗺️ ${escapeHtml(locationUrl)}`);
    }
    if (items) {
      lines.push(`🍩 التفاصيل: ${escapeHtml(truncate(items, itemsLimit))}`);
    }
    lines.push(
      `💰 المجموع الفرعي: ${formatPriceEn(order.subtotal)}`,
      `🛵 رسوم التوصيل: ${formatPriceEn(order.deliveryFee)}`,
      `✅ الإجمالي: <b>${formatPriceEn(order.total)}</b>`,
      `💳 طريقة الدفع: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
      `📅 موعد التوصيل: ${escapeHtml(deliveryDateLabel(order.deliveryDate))}`,
    );

    const caption = lines.join("\n");
    if (caption.length <= MAX_PHOTO_CAPTION_LENGTH) {
      return caption;
    }
    if (addressLimit <= 40 && itemsLimit <= 60) {
      // Extremely unlikely. Cut on a line boundary so no HTML tag is left open.
      const boundary = caption.lastIndexOf("\n", MAX_PHOTO_CAPTION_LENGTH);
      return boundary > 0
        ? caption.slice(0, boundary)
        : caption.slice(0, MAX_PHOTO_CAPTION_LENGTH);
    }
    addressLimit = Math.max(40, Math.floor(addressLimit / 2));
    itemsLimit = Math.max(60, Math.floor(itemsLimit / 2));
  }
}

/**
 * Sends one admin notification. It never throws: failures are ignored so the
 * caller can safely continue with the order result.
 *
 * When a payment proof is provided the photo is uploaded with `sendPhoto`
 * (multipart/form-data); otherwise the existing text message is sent.
 */
export async function sendTelegramOrderNotification(
  order: TelegramOrderNotification,
  paymentProof?: TelegramPaymentProof,
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (paymentProof) {
      const form = new FormData();
      form.append("chat_id", chatId);
      form.append("caption", buildTelegramPhotoCaption(order));
      form.append("parse_mode", "HTML");
      form.append(
        "photo",
        new Blob([paymentProof.data], { type: paymentProof.mimeType }),
        paymentProof.fileName,
      );

      // Do not set Content-Type manually: fetch adds the multipart boundary.
      await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendPhoto`, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
    } else {
      await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: buildTelegramOrderMessage(order),
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      });
    }
  } catch {
    // Ignore notification failures so they never affect checkout.
  } finally {
    clearTimeout(timeout);
  }
}
