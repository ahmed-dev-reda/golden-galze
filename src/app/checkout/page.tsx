import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { CheckoutPageSkeleton } from "@/components/checkout/checkout-page-skeleton";
import { createClient } from "@/utils/supabase/server";
import { parseStorefrontSettings } from "@/lib/settings/storefront-settings";
import { connection } from "next/server";
import { cairoBusinessDate } from "@/lib/order/order-mode";
import { getPreorderDateOptions } from "@/lib/order/preorder-dates-server";
import { buildPageMetadata } from "@/lib/seo/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "إتمام الطلب | جولدن جليز دونات",
  description: "أكمل بيانات التوصيل والدفع لإتمام طلبك من جولدن جليز دونات.",
  noIndex: true,
});

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutPageSkeleton />}>
      <CheckoutContent />
    </Suspense>
  );
}

async function CheckoutContent() {
  await connection();
  const supabase = await createClient();
  const [{ data, error }, thresholdResult] = await Promise.all([
    supabase.rpc("get_storefront_settings"),
    supabase.rpc("get_storefront_delivery_threshold"),
  ]);

  if (error) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <p
          className="rounded-lg border border-line bg-white p-5 text-sm"
          role="alert"
        >
          تعذر تحميل إعدادات التوصيل والدفع. حاول تحديث الصفحة بعد قليل.
        </p>
      </main>
    );
  }

  const settings = parseStorefrontSettings(data);
  if (!settings) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <p
          className="rounded-lg border border-line bg-white p-5 text-sm"
          role="alert"
        >
          إعدادات الطلب غير مكتملة حاليًا. يرجى التواصل مع المتجر.
        </p>
      </main>
    );
  }

  const rawThreshold = thresholdResult.data;
  const parsedThreshold =
    rawThreshold === null || rawThreshold === undefined
      ? 0
      : Number(rawThreshold);
  const freeDeliveryThreshold = Number.isFinite(parsedThreshold)
    ? parsedThreshold
    : 0;

  return (
    <CheckoutForm
      settings={settings}
      todayDate={cairoBusinessDate()}
      preorderDates={await getPreorderDateOptions()}
      freeDeliveryThreshold={freeDeliveryThreshold}
    />
  );
}
