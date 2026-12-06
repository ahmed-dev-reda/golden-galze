import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CartPage } from "@/components/cart/cart-page";
import { CartPageSkeleton } from "@/components/cart/cart-page-skeleton";
import { cairoBusinessDate } from "@/lib/order/order-mode";
import { getPreorderDateOptions } from "@/lib/order/preorder-dates-server";
import { buildPageMetadata } from "@/lib/seo/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "سلة التسوق | جولدن جليز دونات",
  description: "راجع منتجات سلة التسوق قبل إتمام الطلب من جولدن جليز دونات.",
  noIndex: true,
});

export default function CartRoute() {
  return (
    <Suspense fallback={<CartPageSkeleton />}>
      <CartContent />
    </Suspense>
  );
}

async function CartContent() {
  await connection();
  return (
    <CartPage
      todayDate={cairoBusinessDate()}
      preorderDates={await getPreorderDateOptions()}
    />
  );
}
