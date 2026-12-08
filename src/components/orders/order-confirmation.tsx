"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useSyncExternalStore } from "react";
import { MessageCircle } from "lucide-react";
import { formatPrice } from "@/lib/settings/format";
import { buildWhatsAppUrl } from "@/lib/utils";
import { motion } from "motion/react";
import { Reveal } from "@/components/motion/reveal";

type OrderSummaryItem = {
  name: string;
  quantity: number;
  unitPrice: number;
  imageUrl?: string | null;
};

type OrderSummary = {
  orderId: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: "cash" | "instapay";
  receiptUploaded: boolean;
  orderMode?: string;
  fulfillmentDate?: string;
  fulfillmentLabel?: string;
  customerName?: string;
  customerPhone?: string;
  items?: OrderSummaryItem[];
  notes?: string;
  deliveryArea?: string;
  address?: string;
  customerLocationUrl?: string;
};

const confirmationStorageKey = "golden-glaze-last-order";
const serverSnapshot = "__server-render__";

// Product images come from the public Supabase Storage bucket that is already
// allowed in next.config.ts. Older saved summaries have no image, and a
// tampered value must never reach next/image, which throws for hosts outside
// the configured remote patterns.
const productImageHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
})();

function safeProductImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || value === "") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== productImageHost) return null;
    if (!url.pathname.startsWith("/storage/v1/object/public/")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getStoredSummary() {
  return sessionStorage.getItem(confirmationStorageKey) ?? "";
}

function getServerSummary() {
  return serverSnapshot;
}

function parseSummaryItems(value: unknown): OrderSummaryItem[] | null {
  if (!Array.isArray(value)) return null;

  const items: OrderSummaryItem[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return null;
    }
    const item = entry as Record<string, unknown>;
    if (
      typeof item.name !== "string" ||
      item.name.trim() === "" ||
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      typeof item.unitPrice !== "number" ||
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice < 0
    ) {
      return null;
    }
    items.push({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      imageUrl: safeProductImageUrl(item.imageUrl),
    });
  }
  return items;
}

function parseSummary(value: unknown): OrderSummary | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.orderId !== "string" ||
    typeof record.subtotal !== "number" ||
    !Number.isFinite(record.subtotal) ||
    record.subtotal < 0 ||
    typeof record.deliveryFee !== "number" ||
    !Number.isFinite(record.deliveryFee) ||
    record.deliveryFee < 0 ||
    typeof record.total !== "number" ||
    !Number.isFinite(record.total) ||
    record.total < 0 ||
    (record.paymentMethod !== "cash" && record.paymentMethod !== "instapay") ||
    typeof record.receiptUploaded !== "boolean" ||
    (record.orderMode !== undefined &&
      record.orderMode !== "today" &&
      record.orderMode !== "preorder") ||
    (record.fulfillmentDate !== undefined &&
      typeof record.fulfillmentDate !== "string") ||
    (record.fulfillmentLabel !== undefined &&
      typeof record.fulfillmentLabel !== "string") ||
    (record.customerName !== undefined &&
      typeof record.customerName !== "string") ||
    (record.customerPhone !== undefined &&
      typeof record.customerPhone !== "string") ||
    (record.notes !== undefined && typeof record.notes !== "string") ||
    (record.deliveryArea !== undefined &&
      typeof record.deliveryArea !== "string") ||
    (record.address !== undefined && typeof record.address !== "string") ||
    (record.customerLocationUrl !== undefined &&
      typeof record.customerLocationUrl !== "string")
  ) {
    return null;
  }

  const items =
    record.items === undefined ? undefined : parseSummaryItems(record.items);
  if (items === null) {
    return null;
  }

  return { ...(record as OrderSummary), items };
}

export function OrderConfirmation({
  orderId,
  whatsappNumber,
}: {
  orderId: string;
  whatsappNumber: string;
}) {
  const savedSummary = useSyncExternalStore(
    subscribeToStorage,
    getStoredSummary,
    getServerSummary,
  );
  const summary = useMemo(() => {
    if (!savedSummary || savedSummary === serverSnapshot) return null;
    try {
      const parsed = parseSummary(JSON.parse(savedSummary) as unknown);
      return parsed?.orderId === orderId ? parsed : null;
    } catch {
      return null;
    }
  }, [orderId, savedSummary]);

  const whatsappUrl = buildWhatsAppUrl(whatsappNumber);

  if (!orderId) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <Reveal className="mx-auto max-w-xl rounded-xl border border-line bg-white px-5 py-9 text-center">
          <h1 className="mb-2 mt-0 text-2xl font-bold">تأكيد الطلب</h1>
          <p className="mb-5 text-muted">
            لا يوجد رقم طلب لعرضه. يمكنك العودة للمتجر أو مراسلة المتجر عبر
            واتساب إن كنت بحاجة للمساعدة.
          </p>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
            href="/"
          >
            العودة للتسوق
          </Link>
        </Reveal>
      </main>
    );
  }

  if (savedSummary === serverSnapshot) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <p
          className="mx-auto max-w-xl rounded-lg border border-line bg-white p-5 text-sm"
          role="status"
        >
          جارٍ تحميل تأكيد الطلب...
        </p>
      </main>
    );
  }

  if (!summary) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <Reveal className="mx-auto max-w-xl rounded-xl border border-line bg-white px-5 py-9 text-center">
          <h1 className="mb-2 mt-0 text-2xl font-bold">
            بيانات التأكيد غير متاحة
          </h1>
          <p className="mb-5 text-muted">
            لم نعثر على تفاصيل تأكيد محفوظة لهذا الطلب. احتفظ برقم الطلب الظاهر
            أدناه وتواصل مع المتجر عبر واتساب للتحقق من حالته.
          </p>
          <p
            className="mb-5 break-all rounded-md bg-page p-3 text-sm font-semibold"
            dir="ltr"
          >
            {orderId}
          </p>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
            href="/"
          >
            العودة للتسوق
          </Link>
        </Reveal>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
      <Reveal className="mx-auto my-5 max-w-xl rounded-xl border border-line bg-white px-5 py-9 text-center">
        <motion.div
          className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand-light text-3xl text-brand"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 260, damping: 18 }}
        >
          ✓
        </motion.div>
        <h1 className="mb-2 mt-0 text-2xl font-bold">تم استلام طلبك</h1>
        {summary.orderMode === "preorder" && (
          <p className="mb-3 rounded-md bg-brand-light p-3 text-sm font-semibold text-brand">
            حجز لبكرة — تاريخ الاستلام:{" "}
            {summary.fulfillmentLabel ?? summary.fulfillmentDate ?? "—"}
          </p>
        )}
        <p className="mb-3 text-muted">احتفظ برقم الطلب لمتابعة حالته.</p>
        <p
          className="mb-5 break-all rounded-md bg-page p-3 text-sm font-semibold"
          dir="ltr"
        >
          {orderId}
        </p>

        <div className="mb-5">
          {whatsappUrl ? (
            <a
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              مراسلة المتجر عبر واتساب
            </a>
          ) : (
            <button
              className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-brand-light px-5 font-semibold text-muted"
              type="button"
              disabled
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              واتساب غير متوفر حاليًا
            </button>
          )}
        </div>

        {summary.items && summary.items.length > 0 && (
          <div className="mb-5 text-start">
            <h2 className="mb-3 mt-0 text-base font-bold">
              المنتجات اللي طلبتها
            </h2>
            <ul className="m-0 grid list-none gap-3 p-0">
              {summary.items.map((item, index) => (
                <li
                  className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3"
                  key={`${item.name}-${index}`}
                >
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-[#f9f4f0]">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={`${item.name} — دونات من جولدن جليز دونات`}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <div
                        className="grid h-full place-items-center text-2xl text-brand-accent"
                        aria-hidden="true"
                      >
                        ✿
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold">
                      {item.name}
                    </p>
                    <p className="m-0 mt-0.5 text-xs text-muted">
                      {item.quantity} × {formatPrice(item.unitPrice)}
                    </p>
                  </div>
                  <span className="text-sm font-bold">
                    {formatPrice(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary?.orderId === orderId && (
          <div className="mb-5 space-y-2 border-y border-line py-4 text-sm">
            <div className="flex justify-between gap-3">
              <span>المنتجات</span>
              <span>{formatPrice(summary.subtotal)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>التوصيل</span>
              <span>{formatPrice(summary.deliveryFee)}</span>
            </div>
            <div className="flex justify-between gap-3 text-base font-bold">
              <span>الإجمالي</span>
              <span>{formatPrice(summary.total)}</span>
            </div>
            <p className="mb-0 pt-1 text-muted">
              طريقة الدفع:{" "}
              {summary.paymentMethod === "cash"
                ? "الدفع عند الاستلام"
                : "InstaPay"}
            </p>
          </div>
        )}

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-soft-surface px-5 font-semibold text-warm"
            href="/"
          >
            العودة للتسوق
          </Link>
        </div>
      </Reveal>
    </main>
  );
}
