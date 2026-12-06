"use server";

import { after } from "next/server";
import { cairoBusinessDate } from "@/lib/order/order-mode";
import {
  ADDRESS_LIMITS,
  cleanAddressPart,
  formatDeliveryAddress,
} from "@/lib/settings/address";
import { getPreorderDateOptions } from "@/lib/order/preorder-dates-server";
import {
  sendTelegramOrderNotification,
  type TelegramPaymentProof,
} from "@/lib/telegram";
import { createClient } from "@/utils/supabase/server";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phonePattern = /^[+]?[0-9]{8,15}$/;

// Server-side limits for the InstaPay payment proof. The browser applies the
// same rules, but the server must never trust them.
const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;
const PAYMENT_PROOF_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export type CreateOrderResult =
  | {
      ok: true;
      orderId: string;
      orderNumber: string;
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
      orderNumber: string;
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

type OrderItemInput = {
  id: string;
  quantity: number;
  mode?: unknown;
  /** Display name sent by the checkout, used only for the admin notification. */
  name?: string;
};

function field(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : null;
}

/** Structural check so the action works in every server runtime. */
function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    "size" in value &&
    "type" in value &&
    "arrayBuffer" in value
  );
}

/** Keeps a safe extension so Telegram can detect the image correctly. */
function paymentProofFileName(name: string, mimeType: string): string {
  const extension =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/webp"
        ? "webp"
        : "jpg";
  const base =
    name
      .replace(/\.[^.]*$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "payment-proof";
  return `${base}.${extension}`;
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
    // The name is optional and only used for the admin notification. The RPC
    // still prices and validates the products from their ids alone.
    const displayName =
      typeof entry.name === "string"
        ? entry.name.trim().replace(/\s+/g, " ").slice(0, 80)
        : "";
    items.push({
      id: entry.id,
      quantity: entry.quantity,
      ...(Object.prototype.hasOwnProperty.call(entry, "mode")
        ? { mode: entry.mode }
        : {}),
      ...(displayName ? { name: displayName } : {}),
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

// Only the exact link the checkout builds is accepted. It keeps the stored
// value canonical and prevents arbitrary URLs from reaching the database.
const mapsUrlPattern =
  /^https:\/\/www\.google\.com\/maps\?q=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

function normalizeCustomerLocationUrl(value: string): string | null {
  const match = mapsUrlPattern.exec(value);
  if (!match) return null;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return `https://www.google.com/maps?q=${latitude},${longitude}`;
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
  if (message.includes("invalid_customer_location_url")) {
    return "رابط الموقع غير صالح. أعد تحديد موقعك وحاول مرة أخرى.";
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
  const rawAddress = field(formData, "address");
  const street = cleanAddressPart(field(formData, "street"));
  const streetLabel = cleanAddressPart(field(formData, "streetLabel"));
  const buildingName = cleanAddressPart(field(formData, "buildingName"));
  const apartment = cleanAddressPart(field(formData, "apartment"));
  const floor = cleanAddressPart(field(formData, "floor"));
  const landmark = cleanAddressPart(field(formData, "landmark"));
  // Older checkout bundles send one `building` field. Accept it as the
  // building name so an open tab from before the upgrade can still check out.
  const legacyBuilding = cleanAddressPart(field(formData, "building"));
  const resolvedBuildingName = buildingName || legacyBuilding;
  // The checkout sends separated fields; older clients may still send one
  // address. Build the organized text server-side when parts are present.
  const hasStructuredAddress =
    street !== "" || resolvedBuildingName !== "" || apartment !== "";
  // The RPC stores `المنطقة: {p_city}` itself, then appends p_address under
  // "العنوان". So p_address must contain the details only, otherwise the area
  // is duplicated in the saved customer address.
  const address = hasStructuredAddress
    ? formatDeliveryAddress({
        area: "",
        street,
        streetLabel,
        buildingName: resolvedBuildingName,
        apartment,
        floor,
        landmark,
      })
    : (rawAddress ?? "");
  const notes = field(formData, "notes") ?? "";
  const paymentMethod = field(formData, "paymentMethod");
  const items = parseItems(field(formData, "items"));
  const rawLocationUrl = field(formData, "customerLocationUrl");
  if (!rawLocationUrl) {
    return {
      ok: false,
      message: "حدد موقع التوصيل على الخريطة قبل تأكيد الطلب.",
    };
  }
  const customerLocationUrl = normalizeCustomerLocationUrl(rawLocationUrl);
  if (customerLocationUrl === null) {
    return {
      ok: false,
      message: "رابط الموقع غير صالح. أعد تحديد موقعك وحاول مرة أخرى.",
    };
  }
  // The RPC only receives the delivery date. The mode is validated here and
  // must match that date; stock rules are derived from the date itself.
  const deliveryDate = field(formData, "deliveryDate");
  const normalizedPhone = phone ? normalizePhone(phone) : "";
  const normalizedAlternatePhone = normalizePhone(alternatePhone);

  // The client only suggests a date; validate it against server-generated
  // options before sending it to the RPC.
  const allowedDates = new Set([
    cairoBusinessDate(),
    ...(await getPreorderDateOptions()).map((option) => option.value),
  ]);
  if (!deliveryDate || !allowedDates.has(deliveryDate)) {
    return { ok: false, message: "تاريخ الاستلام المختار غير صالح." };
  }
  // The RPC only receives the date, so the mode must be consistent with it:
  // today's date means same-day stock rules, later dates mean preorder.
  const isSameDayDelivery = deliveryDate === cairoBusinessDate();

  const structuredAddressIsValid =
    !hasStructuredAddress ||
    (street.length >= 2 &&
      street.length <= ADDRESS_LIMITS.street &&
      resolvedBuildingName.length >= 1 &&
      resolvedBuildingName.length <= ADDRESS_LIMITS.buildingName &&
      apartment.length <= ADDRESS_LIMITS.apartment &&
      (apartment.length >= 1 || legacyBuilding !== "") &&
      floor.length <= ADDRESS_LIMITS.floor &&
      streetLabel.length <= ADDRESS_LIMITS.streetLabel &&
      landmark.length <= ADDRESS_LIMITS.landmark);
  const addressIsValid = hasStructuredAddress
    ? structuredAddressIsValid &&
      address.length > 0 &&
      address.length <= ADDRESS_LIMITS.combined
    : Boolean(address) &&
      address.length >= 8 &&
      address.length <= ADDRESS_LIMITS.combined;

  if (
    !name ||
    name.length < 2 ||
    name.length > 120 ||
    !phonePattern.test(normalizedPhone) ||
    (normalizedAlternatePhone !== "" &&
      !phonePattern.test(normalizedAlternatePhone)) ||
    !city ||
    city.length > ADDRESS_LIMITS.area ||
    !addressIsValid ||
    notes.length > 500 ||
    !items ||
    (paymentMethod !== "cash" && paymentMethod !== "instapay")
  ) {
    return {
      ok: false,
      message: "راجع البيانات المدخلة ومحتويات السلة وحاول مرة أخرى.",
    };
  }

  // InstaPay requires a payment proof. It is validated here and read into memory
  // before the RPC so it can be forwarded to Telegram after the order succeeds.
  // Cash orders never upload or send an image.
  let paymentProof: TelegramPaymentProof | undefined;
  if (paymentMethod === "instapay") {
    const proofFile = formData.get("paymentProof");
    if (!isUploadedFile(proofFile) || proofFile.size === 0) {
      return {
        ok: false,
        message: "ارفع صورة إثبات التحويل عشان نقدر نأكد طلب InstaPay.",
      };
    }
    if (!PAYMENT_PROOF_TYPES.has(proofFile.type)) {
      return {
        ok: false,
        message: "صورة إثبات التحويل لازم تكون JPG أو PNG أو WEBP.",
      };
    }
    if (proofFile.size > MAX_PAYMENT_PROOF_BYTES) {
      return {
        ok: false,
        message: "حجم صورة إثبات التحويل لازم يكون 5 ميجابايت أو أقل.",
      };
    }
    let proofData: ArrayBuffer;
    try {
      proofData = await proofFile.arrayBuffer();
    } catch {
      return {
        ok: false,
        message: "تعذر قراءة صورة إثبات التحويل. حاول رفعها مرة أخرى.",
      };
    }
    paymentProof = {
      data: proofData,
      mimeType: proofFile.type,
      fileName: paymentProofFileName(proofFile.name, proofFile.type),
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
    p_customer_location_url: customerLocationUrl,
  };

  // The location is required, so there is no legacy fallback that would save
  // the order without it. If the deployed function is out of date, the error
  // is surfaced instead of silently dropping the location.
  const { data, error } = await supabase.rpc("create_guest_order", rpcArgs);

  if (error) {
    return { ok: false, message: mapCreateError(error.message) };
  }

  const row = rpcRow(data);
  const rawOrderNumber = row?.order_number;
  const legacyId = row?.order_id;
  // Prefer the human-facing ORD-### number; fall back to the UUID only for
  // older functions that do not return order_number yet.
  const orderId =
    typeof rawOrderNumber === "string" && /^ORD-\d{3,}$/.test(rawOrderNumber)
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
    // A null/empty result means the database function did not return the
    // confirmation payload (for example, a STABLE stub returning no rows).
    console.error("Guest order RPC returned an invalid response.", data, error);
    return {
      ok: false,
      message: "تم إرسال الطلب لكن تعذر قراءة بيانات التأكيد.",
    };
  }

  // Notify the admin only after the order succeeded and the confirmation
  // payload is valid. `after` runs once the response is sent, so a slow or
  // failing Telegram call never delays checkout, never changes the result, and
  // never causes the order RPC to run again.
  after(async () => {
    await sendTelegramOrderNotification(
      {
        orderNumber: orderId,
        customerName: name,
        phone: normalizedPhone,
        alternatePhone: normalizedAlternatePhone,
        city,
        address,
        items: items.map((item) => ({
          name: item.name ?? `#${item.id.slice(0, 8)}`,
          quantity: item.quantity,
        })),
        subtotal,
        deliveryFee,
        total,
        paymentMethod,
        deliveryDate,
        locationUrl: customerLocationUrl,
      },
      paymentProof,
    );
  });

  return {
    ok: true,
    orderId,
    orderNumber: orderId.startsWith("ORD-") ? orderId : "",
    subtotal,
    deliveryFee,
    total,
    paymentMethod,
    proofUploaded: Boolean(paymentProof),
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
