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
  /** Validated at checkout time: same-day stock order or a future preorder. */
  orderMode: "today" | "preorder";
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
  if (method === "instapay") return "انستاباي";
  return method;
}

function orderModeLabel(mode: TelegramOrderNotification["orderMode"]): string {
  return mode === "today" ? "Today" : "Preorder";
}

function orderModeLabelAr(
  mode: TelegramOrderNotification["orderMode"],
): string {
  return mode === "today" ? "النهاردة" : "حجز";
}

/** "2026-12-09" -> "الأربعاء، 9 ديسمبر 2026"; anything else is kept as-is. */
function deliveryDateLabel(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return inline(value);
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function buildTelegramOrderMessage(
  order: TelegramOrderNotification,
): string {
  const lines: string[] = [
    "🍩 <b>طلب جديد</b>",
    `🕒 نوع الطلب: ${orderModeLabel(order.orderMode).toLowerCase() === "today" ? "طلب النهاردة" : "حجز لبكرة"}`,
    `🧾 رقم الطلب: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
    `👤 اسم العميل: ${escapeHtml(inline(order.customerName))}`,
    `📞 رقم الهاتف: ${escapeHtml(inline(order.phone))}`,
  ];

  const alternatePhone = order.alternatePhone
    ? inline(order.alternatePhone)
    : "";

  if (alternatePhone) {
    lines.push(`📞 رقم هاتف بديل: ${escapeHtml(alternatePhone)}`);
  }

  lines.push(`📍 المنطقة: ${escapeHtml(inline(order.city))}`);

  if (order.address.trim()) {
    lines.push(`🏠 العنوان بالتفصيل: ${escapeHtml(order.address.trim())}`);
  }

  if (order.locationUrl?.trim()) {
    const url = escapeHtml(order.locationUrl.trim());
    lines.push(`🗺️ موقع العميل: ${url}`);
  }

  lines.push("", "🍩 <b>تفاصيل الطلب:</b>");

  for (const item of order.items) {
    lines.push(
      `• ${item.quantity} × ${escapeHtml(inline(item.name) || "صنف")}`,
    );
  }

  lines.push(
    "",
    `💰 المجموع الفرعي: ${order.subtotal}`,
    `🛵 رسوم التوصيل: ${order.deliveryFee}`,
    `✅ الإجمالي: <b>${order.total}</b>`,
    `💳 طريقة الدفع: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
    `📅 موعد التوصيل: ${escapeHtml(deliveryDateLabel(order.deliveryDate))}`,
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
    .map((item) => `${item.quantity}× ${inline(item.name) || "صنف"}`)
    .join("، ");

  let addressLimit = 180;
  let itemsLimit = 320;

  for (;;) {
    const lines = [
      "🍩 <b>طلب جديد</b>",
      `🧾 رقم الطلب: <code>${escapeHtml(inline(order.orderNumber))}</code>`,
      `🕒 نوع الطلب: ${orderModeLabelAr(order.orderMode)}`,
      `👤 اسم العميل: ${escapeHtml(inline(order.customerName))}`,
      `📞 رقم الهاتف: ${escapeHtml(inline(order.phone))}`,
      `📍 المنطقة: ${escapeHtml(inline(order.city))}`,
    ];

    if (address) {
      lines.push(
        `🏠 العنوان بالتفصيل: ${escapeHtml(truncate(address, addressLimit))}`,
      );
    }

    if (locationUrl) {
      lines.push(`🗺️ موقع العميل: ${escapeHtml(locationUrl)}`);
    }

    if (items) {
      lines.push(`🍩 تفاصيل الطلب: ${escapeHtml(truncate(items, itemsLimit))}`);
    }

    lines.push(
      `💰 المجموع الفرعي: ${order.subtotal}`,
      `🛵 رسوم التوصيل: ${order.deliveryFee}`,
      `✅ الإجمالي: <b>${order.total}</b>`,
      `💳 طريقة الدفع: ${escapeHtml(paymentLabel(order.paymentMethod))}`,
      `📅 موعد التوصيل: ${escapeHtml(deliveryDateLabel(order.deliveryDate))}`,
    );

    const caption = lines.join("\n");

    if (caption.length <= MAX_PHOTO_CAPTION_LENGTH) {
      return caption;
    }

    if (addressLimit <= 40 && itemsLimit <= 60) {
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
