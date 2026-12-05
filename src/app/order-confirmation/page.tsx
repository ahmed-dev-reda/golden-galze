import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderConfirmation } from "@/components/orders/order-confirmation";
import { parseStorefrontSettings } from "@/lib/storefront-settings";
import { createClient } from "@/utils/supabase/server";
import { connection } from "next/server";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "تأكيد الطلب | جولدن جليز دونات",
  description: "تفاصيل تأكيد طلبك من جولدن جليز دونات.",
  noIndex: true,
});

type OrderConfirmationPageProps = {
  searchParams: Promise<{
    orderId?: string;
    orderNumber?: string;
  }>;
};

// New orders use a human-readable ORD-### number; older rows use a UUID.
// The value is only displayed, never sent to a query.
const orderIdPattern =
  /^(?:ORD-\d{3,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function ConfirmationLoading() {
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

export default function OrderConfirmationPage({
  searchParams,
}: OrderConfirmationPageProps) {
  return (
    <Suspense fallback={<ConfirmationLoading />}>
      <ConfirmationContent searchParams={searchParams} />
    </Suspense>
  );
}

async function getStoreWhatsAppNumber(): Promise<string> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_storefront_settings");
    if (error) return "";
    const settings = parseStorefrontSettings(data);
    return settings?.whatsapp ?? "";
  } catch {
    return "";
  }
}

async function ConfirmationContent({
  searchParams,
}: OrderConfirmationPageProps) {
  await connection();
  const [params, whatsappNumber] = await Promise.all([
    searchParams,
    getStoreWhatsAppNumber(),
  ]);
  const orderId =
    params.orderId && orderIdPattern.test(params.orderId) ? params.orderId : "";
  const orderNumber =
    params.orderNumber && /^ORD-\d{3,}$/i.test(params.orderNumber)
      ? params.orderNumber
      : orderId.startsWith("ORD-")
        ? orderId
        : "";

  return (
    <OrderConfirmation
      orderId={orderId}
      whatsappNumber={whatsappNumber}
      orderNumber={orderNumber}
    />
  );
}
