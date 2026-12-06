import { formatPrice, productName } from "@/lib/settings/format";

export type WhatsAppOrderItem = {
  name: string;
  quantity: number;
  unitPrice: number;
};

export type WhatsAppOrderSummary = {
  orderId: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: "cash" | "instapay";
  orderMode?: string;
  fulfillmentDate?: string;
  fulfillmentLabel?: string;
  customerName?: string;
  customerPhone?: string;
  items?: WhatsAppOrderItem[];
  notes?: string;
  deliveryArea?: string;
  address?: string;
  customerLocationUrl?: string;
};

/** Builds the message sent to the store on WhatsApp after checkout. */
export function buildOrderMessage(
  summary: WhatsAppOrderSummary,
  reference: string,
): string {
  const lines: string[] = ["مرحبًا 👋 ده ملخص طلبي:", ""];

  lines.push(`🧾 رقم الطلب: ${reference}`);
  if (summary.customerName) lines.push(`👤 الاسم: ${summary.customerName}`);
  if (summary.customerPhone) lines.push(`📞 الهاتف: ${summary.customerPhone}`);
  if (summary.deliveryArea) lines.push(`📍 المنطقة: ${summary.deliveryArea}`);
  if (summary.address) lines.push(`🏠 العنوان: ${summary.address}`);
  if (summary.customerLocationUrl) {
    lines.push(`🗺️ الموقع: ${summary.customerLocationUrl}`);
  }

  if (summary.orderMode === "preorder") {
    lines.push("🗓️ نوع الطلب: حجز مسبق");
  } else if (summary.orderMode === "today") {
    lines.push("🗓️ نوع الطلب: طلب لليوم");
  }
  const fulfillment = summary.fulfillmentLabel ?? summary.fulfillmentDate;
  if (fulfillment) lines.push(`📅 تاريخ الاستلام: ${fulfillment}`);

  if (summary.items && summary.items.length > 0) {
    lines.push("", "🍩 المنتجات:");
    for (const item of summary.items) {
      lines.push(
        `• ${item.quantity} × ${productName(item.name)} — ${formatPrice(
          item.unitPrice * item.quantity,
        )}`,
      );
    }
  }

  lines.push(
    "",
    `💰 المجموع الفرعي: ${formatPrice(summary.subtotal)}`,
    `🛵 التوصيل: ${formatPrice(summary.deliveryFee)}`,
    `✅ الإجمالي: ${formatPrice(summary.total)}`,
    `💳 طريقة الدفع: ${
      summary.paymentMethod === "cash" ? "الدفع عند الاستلام" : "InstaPay"
    }`,
  );

  if (summary.notes) {
    lines.push("", `📝 ملاحظات: ${summary.notes}`);
  }

  return lines.join("\n");
}
