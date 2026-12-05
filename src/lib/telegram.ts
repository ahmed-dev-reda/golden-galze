import { appendFile } from "node:fs/promises";
import { formatPrice } from "@/lib/format";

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

async function diag(message: string): Promise<void> {
  try {
    await appendFile(
      "C:/Users/reda/AppData/Local/Temp/opencode/telegram-diag.log",
      `${new Date().toISOString()} ${message}\n`,
    );
  } catch {
    // Diagnostics must never affect the notification.
  }
}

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
  if (method === "cash") return "الدفع عند الاستلام";
  if (method === "instapay") return "إنستاباي";
  return method;
}

export function buildTelegramOrderMessage(
  order: TelegramOrderNotification,
): string {
  const lines: string[] = [
    "🍩 <b>طلب جديد</b>",
    `🧾 رقم الطلب: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
    `👤 الاسم: ${escapeHtml(inline(order.customerName))}`,
    `📞 الهاتف: ${escapeHtml(inline(order.phone))}`,
  ];

  const alternatePhone = order.alternatePhone
    ? inline(order.alternatePhone)
    : "";
  if (alternatePhone) {
    lines.push(`📞 رقم بديل: ${escapeHtml(alternatePhone)}`);
  }

  lines.push(`📍 المنطقة: ${escapeHtml(inline(order.city))}`);
  if (order.address.trim()) {
    lines.push(`🏠 العنوان: ${escapeHtml(order.address.trim())}`);
  }
  if (order.locationUrl?.trim()) {
    const url = escapeHtml(order.locationUrl.trim());
    lines.push(`🗺️ ${url}`);
  }

  lines.push("", "🍩 <b>المنتجات:</b>");
  for (const item of order.items) {
    lines.push(
      `• ${item.quantity} × ${escapeHtml(inline(item.name) || "منتج")}`,
    );
  }

  lines.push(
    "",
    `💰 المجموع الفرعي: ${formatPrice(order.subtotal)}`,
    `🛵 التوصيل: ${formatPrice(order.deliveryFee)}`,
    `✅ الإجمالي: <b>${formatPrice(order.total)}</b>`,
    `💳 طريقة الدفع: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
    `📅 تاريخ التوصيل: ${escapeHtml(inline(order.deliveryDate))}`,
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
    .map((item) => `${item.quantity}× ${inline(item.name) || "منتج"}`)
    .join("، ");

  let addressLimit = 180;
  let itemsLimit = 320;

  for (;;) {
    const lines = [
      "🍩 <b>طلب جديد</b>",
      `🧾 رقم الطلب: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
      `👤 الاسم: ${escapeHtml(inline(order.customerName))}`,
      `📞 الهاتف: ${escapeHtml(inline(order.phone))}`,
      `📍 المنطقة: ${escapeHtml(inline(order.city))}`,
    ];
    if (address) {
      lines.push(`🏠 العنوان: ${escapeHtml(truncate(address, addressLimit))}`);
    }
    if (locationUrl) {
      lines.push(`🗺️ ${escapeHtml(locationUrl)}`);
    }
    if (items) {
      lines.push(`🍩 المنتجات: ${escapeHtml(truncate(items, itemsLimit))}`);
    }
    lines.push(
      `💰 المجموع الفرعي: ${formatPrice(order.subtotal)}`,
      `🛵 التوصيل: ${formatPrice(order.deliveryFee)}`,
      `✅ الإجمالي: <b>${formatPrice(order.total)}</b>`,
      `💳 طريقة الدفع: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
      `📅 تاريخ التوصيل: ${escapeHtml(inline(order.deliveryDate))}`,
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
 * Sends one admin notification. It never throws: failures are logged without
 * the bot token so the caller can safely ignore the result.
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

  await diag(
    `called token=${Boolean(token)} chat=${Boolean(chatId)} photo=${Boolean(paymentProof)}`,
  );

  if (!token || !chatId) {
    console.error(
      "Telegram notification skipped: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing.",
    );
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response: Response;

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
      response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendPhoto`, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
    } else {
      response = await fetch(
        `${TELEGRAM_API_BASE}/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: buildTelegramOrderMessage(order),
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
          signal: controller.signal,
        },
      );
    }

    await diag(`response status=${response.status} ok=${response.ok}`);

    if (!response.ok) {
      // The request URL contains the token, so only the status and a sanitized
      // description are logged.
      let description = "";
      try {
        const body = (await response.json()) as { description?: unknown };
        if (typeof body.description === "string") {
          description = body.description
            .slice(0, 200)
            .replaceAll(token, "[redacted]");
        }
      } catch {
        // Ignore an unreadable error body.
      }
      console.error("Telegram notification failed.", {
        status: response.status,
        description,
      });
    }
  } catch (error) {
    await diag(
      `error name=${error instanceof Error ? error.name : "unknown"} message=${(error instanceof Error ? error.message : "unknown").replaceAll(token, "[redacted]")}`,
    );
    if (error instanceof Error && error.name === "AbortError") {
      console.error("Telegram notification timed out.");
    } else {
      console.error(
        "Telegram notification request failed.",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  } finally {
    clearTimeout(timeout);
  }
}
