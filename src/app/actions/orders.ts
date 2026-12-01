"use server";

import { cairoBusinessDate, isOrderMode } from "@/lib/order-mode";
import { getPreorderDateOptions } from "@/lib/preorder-dates";
import { createClient } from "@/utils/supabase/server";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phonePattern = /^[+]?[0-9]{8,15}$/;

export type CreateOrderResult =
  | {
      ok: true;
      orderId: string;
      subtotal: number;
      deliveryFee: number;
      total: number;
      paymentMethod: "cash" | "instapay";
      proofUploaded: boolean;
    }
  | {
      ok: false;
      message: string;
    }
  | {
      ok: false;
      orderCreated: true;
      orderId: string;
      subtotal: number;
      deliveryFee: number;
      total: number;
      paymentMethod: "instapay";
      message: string;
    };

export type TrackedOrder = {
  orderId: string;
  status: string;
  total: number;
  paymentMethod: string;
  paymentProof: boolean;
  createdAt: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
  }>;
};

export type TrackOrderResult =
  | { ok: true; order: TrackedOrder }
  | { ok: false; message: string };

type OrderItemInput = { id: string; quantity: number; mode?: unknown };

function field(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : null;
}

function normalizePhone(value: string): string {
  return value
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - (digit >= "۰" ? 1776 : 1632)),
    )
    .replace(/[\s()-]/g, "");
}

function parseItems(value: string | null): OrderItemInput[] | null {
  if (!value) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 30) {
    return null;
  }

  const items: OrderItemInput[] = [];
  const ids = new Set<string>();

  for (const entry of parsed as unknown[]) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      !uuidPattern.test(entry.id) ||
      typeof entry.quantity !== "number" ||
      !Number.isInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 50 ||
      ids.has(entry.id)
    ) {
      return null;
    }

    ids.add(entry.id);
    items.push({
      id: entry.id,
      quantity: entry.quantity,
      ...(Object.prototype.hasOwnProperty.call(entry, "mode")
        ? { mode: entry.mode }
        : {}),
    });
  }

  return items;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rpcRow(value: unknown): Record<string, unknown> | null {
  const row = Array.isArray(value) ? value[0] : value;
  return isRecord(row) ? row : null;
}

function amount(value: unknown): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function mapCreateError(message: string): string {
  if (message.includes("customer_blocked")) {
    return "لا يمكن استلام الطلب لهذا الرقم لانه محظور. تواصل مع المتجر للمساعدة.";
  }
  if (message.includes("product_unavailable")) {
    return "أحد المنتجات في سلتك لم يعد متاحًا. حدّث السلة وحاول مرة أخرى.";
  }
  if (message.includes("ordering_disabled")) {
    return "المتجر لا يستقبل الطلبات حاليًا.";
  }
  if (message.includes("delivery_location_unavailable")) {
    return "منطقة التوصيل المختارة غير متاحة حاليًا.";
  }
  if (
    message.includes("insufficient_stock") ||
    message.includes("stock_unavailable")
  ) {
    return "الكمية المطلوبة لم تعد متاحة. راجع السلة وحاول مرة أخرى.";
  }
  if (message.includes("invalid_delivery_date")) {
    return "تاريخ الاستلام المختار غير صالح. اختر يومًا من الأيام المتاحة.";
  }
  if (
    message.includes("invalid_order_mode") ||
    message.includes("mixed_order_items")
  ) {
    return "نوع الطلب غير صالح. لا يمكن خلط دوناتس النهاردة مع الحجز لبكرة.";
  }
  if (message.includes("payment_method_disabled")) {
    return "طريقة الدفع المختارة غير متاحة حاليًا.";
  }
  if (message.includes("invalid_customer_details")) {
    return "راجع بيانات الاسم ورقم الهاتف والعنوان وحاول مرة أخرى.";
  }
  if (
    message.includes("invalid_order_items") ||
    message.includes("duplicate_order_items")
  ) {
    return "محتويات السلة غير صالحة. حدّث السلة وحاول مرة أخرى.";
  }
  if (
    message.includes("store_settings_missing") ||
    message.includes("invalid_delivery_fee_configuration")
  ) {
    return "تعذر التحقق من إعدادات التوصيل. حاول مرة أخرى لاحقًا.";
  }
  return "تعذر تسجيل الطلب. حاول مرة أخرى.";
}

function parseTrackedOrder(value: unknown): TrackedOrder | null {
  const row = rpcRow(value);
  if (!row) return null;

  const {
    order_id,
    status,
    total,
    payment_method,
    payment_proof,
    created_at,
    items,
  } = row;
  const parsedTotal = amount(total);
  if (
    typeof order_id !== "string" ||
    !uuidPattern.test(order_id) ||
    typeof status !== "string" ||
    parsedTotal === null ||
    typeof payment_method !== "string" ||
    typeof payment_proof !== "boolean" ||
    typeof created_at !== "string" ||
    !Array.isArray(items)
  ) {
    return null;
  }

  const parsedItems: TrackedOrder["items"] = [];
  for (const item of items) {
    if (!isRecord(item)) return null;
    const unitPrice = amount(item.unitPrice);
    if (
      typeof item.name !== "string" ||
      unitPrice === null ||
      typeof item.quantity !== "number" ||
      !Number.isFinite(item.quantity) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1
    ) {
      return null;
    }
    parsedItems.push({
      name: item.name,
      quantity: item.quantity,
      unitPrice,
    });
  }

  return {
    orderId: order_id,
    status,
    total: parsedTotal,
    paymentMethod: payment_method,
    paymentProof: payment_proof,
    createdAt: created_at,
    items: parsedItems,
  };
}

export async function createOrder(
  formData: FormData,
): Promise<CreateOrderResult> {
  const name = field(formData, "name");
  const phone = field(formData, "phone");
  const alternatePhone = field(formData, "alternatePhone") ?? "";
  const city = field(formData, "city");
  const address = field(formData, "address");
  const notes = field(formData, "notes") ?? "";
  const paymentMethod = field(formData, "paymentMethod");
  const items = parseItems(field(formData, "items"));
  // The RPC only receives the delivery date. The mode is validated here and
  // must match that date; stock rules are derived from the date itself.
  const orderMode = field(formData, "orderMode");
  const deliveryDate = field(formData, "deliveryDate");
  const normalizedPhone = phone ? normalizePhone(phone) : "";
  const normalizedAlternatePhone = normalizePhone(alternatePhone);

  if (!isOrderMode(orderMode)) {
    return { ok: false, message: "نوع الطلب غير صالح." };
  }

  // The client only suggests a date; validate it against server-generated
  // options before sending it to the RPC.
  const allowedDates = getPreorderDateOptions().map((option) => option.value);
  if (!deliveryDate || !allowedDates.includes(deliveryDate)) {
    return { ok: false, message: "تاريخ الاستلام المختار غير صالح." };
  }
  // The RPC only receives the date, so the mode must be consistent with it:
  // today's date means same-day stock rules, later dates mean preorder.
  const isSameDayDelivery = deliveryDate === cairoBusinessDate();
  if (
    (orderMode === "today" && !isSameDayDelivery) ||
    (orderMode === "preorder" && isSameDayDelivery)
  ) {
    return { ok: false, message: "نوع الطلب لا يطابق تاريخ الاستلام المختار." };
  }
  if (
    items &&
    items.some((item) => item.mode !== undefined && item.mode !== orderMode)
  ) {
    return {
      ok: false,
      message: "لا يمكن خلط دوناتس النهاردة مع الحجز لبكرة في نفس الطلب.",
    };
  }

  if (
    !name ||
    name.length < 2 ||
    name.length > 120 ||
    !phonePattern.test(normalizedPhone) ||
    (normalizedAlternatePhone !== "" &&
      !phonePattern.test(normalizedAlternatePhone)) ||
    !city ||
    city.length > 100 ||
    !address ||
    address.length < 8 ||
    address.length > 500 ||
    notes.length > 500 ||
    !items ||
    (paymentMethod !== "cash" && paymentMethod !== "instapay")
  ) {
    return {
      ok: false,
      message: "راجع البيانات المدخلة ومحتويات السلة وحاول مرة أخرى.",
    };
  }

  const supabase = await createClient();

  // Early, friendly validation for same-day orders. The RPC must still lock
  // rows and deduct stock atomically to prevent concurrent overselling.
  if (isSameDayDelivery) {
    const { data: stockRows, error: stockError } = await supabase
      .from("donuts")
      .select("id, today_stock, is_available")
      .in(
        "id",
        items.map((item) => item.id),
      );

    if (stockError) {
      console.error("Unable to verify today's stock.", stockError.message);
      return { ok: false, message: "تعذر التحقق من الكمية المتاحة اليوم." };
    }

    const stockById = new Map(
      (stockRows ?? []).map(
        (row: {
          id: string;
          today_stock: number | string | null;
          is_available: boolean;
        }) => [row.id, row],
      ),
    );

    for (const item of items) {
      const row = stockById.get(item.id);
      // today_stock is numeric in Supabase: NULL means no stock at all.
      const raw = row?.today_stock;
      const available = raw === null || raw === undefined ? null : Number(raw);
      if (
        !row?.is_available ||
        available === null ||
        !Number.isFinite(available) ||
        Math.floor(available) < item.quantity
      ) {
        return {
          ok: false,
          message: "بعض المنتجات غير متاحة بالكمية المطلوبة اليوم.",
        };
      }
    }
  }

  const rpcArgs: Record<string, unknown> = {
    p_name: name,
    p_phone: phone,
    p_alternate_phone: alternatePhone,
    p_city: city,
    p_address: address,
    p_notes: notes,
    p_payment_method: paymentMethod,
    p_items: items.map(({ id, quantity }) => ({ id, quantity })),
    p_delivery_date: deliveryDate,
  };

  let { data, error } = await supabase.rpc("create_guest_order", rpcArgs);

  // Until the database function is updated to accept p_delivery_date, fall
  // back to its current 8-argument signature so checkout keeps working.
  if (error?.code === "PGRST202" && error.message.includes("p_delivery_date")) {
    console.warn(
      "create_guest_order uses legacy signature; delivery date not stored.",
    );
    delete rpcArgs.p_delivery_date;
    ({ data, error } = await supabase.rpc("create_guest_order", rpcArgs));
  }

  if (error) {
    console.error("Guest order creation failed.", {
      code: error.code,
      message: error.message,
    });
    return { ok: false, message: mapCreateError(error.message) };
  }

  const row = rpcRow(data);
  const rawOrderNumber = row?.order_number;
  const legacyId = row?.order_id;
  // Prefer the human-facing ORD-### number; fall back to the UUID only for
  // older functions that do not return order_number yet.
  const orderId =
    typeof rawOrderNumber === "string" && /^ORD-\d{3}$/.test(rawOrderNumber)
      ? rawOrderNumber
      : typeof legacyId === "string" && uuidPattern.test(legacyId)
        ? legacyId
        : null;
  const subtotal = amount(row?.subtotal);
  const deliveryFee = amount(row?.delivery_fee) ?? amount(row?.dilivery_fee);
  const total = amount(row?.total);
  if (
    orderId === null ||
    subtotal === null ||
    deliveryFee === null ||
    total === null
  ) {
    console.error("Guest order RPC returned an invalid response.");
    console.error(error);
    return {
      ok: false,
      message: "تم إرسال الطلب لكن تعذر قراءة بيانات التأكيد.",
    };
  }

  // No payment images are uploaded or linked anymore.
  return {
    ok: true,
    orderId,
    subtotal,
    deliveryFee,
    total,
    paymentMethod,
    proofUploaded: false,
  };
}

export async function trackGuestOrder(
  formData: FormData,
): Promise<TrackOrderResult> {
  const orderId = field(formData, "orderId");
  const phone = field(formData, "phone");
  const normalizedPhone = phone ? normalizePhone(phone) : "";

  if (
    !orderId ||
    !uuidPattern.test(orderId) ||
    !phonePattern.test(normalizedPhone)
  ) {
    return {
      ok: false,
      message: "أدخل رقم الطلب ورقم الهاتف المسجل عليه الطلب بشكل صحيح.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("track_guest_order", {
    p_order_id: orderId,
    p_phone: normalizedPhone,
  });

  if (error) {
    console.error("Guest order tracking failed.", {
      code: error.code,
      message: error.message,
    });
    return { ok: false, message: "تعذر جلب حالة الطلب الآن. حاول مرة أخرى." };
  }

  const order = parseTrackedOrder(data);
  if (!order) {
    return {
      ok: false,
      message: "لم نعثر على طلب مطابق. راجع رقم الطلب ورقم الهاتف.",
    };
  }

  return { ok: true, order };
}
