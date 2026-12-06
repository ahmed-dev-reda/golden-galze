import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OrderModeSelector } from "@/components/welcome/buttons";
import { HomePageSkeleton } from "@/components/welcome/home-page-skeleton";
import { cairoBusinessDate } from "@/lib/order/order-mode";
import { ProductGrid } from "@/components/products/product-grid";
import { ProductGridSkeleton } from "@/components/products/product-skeleton-grid";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPreorderDateOptions } from "@/lib/order/preorder-dates-server";
import { getStorefrontContent } from "@/lib/settings/storefront-content";
import { JsonLd } from "@/components/seo/json-ld";
import { buildWebsiteJsonLd } from "@/lib/seo/structured-data";
import { buildPageMetadata } from "@/lib/seo/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "جولدن جليز دونات | دونات محشي وميني دونات طازة",
  description:
    "اطلب دونات محشي وميني دونات طازة أونلاين من جولدن جليز دونات، مع توصيل في العصافرة وسيدي بشر. اختار نكهتك المفضلة وحدد الكمية.",
  path: "/",
});

export default function HomePage() {
  return (
    <Suspense fallback={<HomePageSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const [content, preorderDates] = await Promise.all([
    getStorefrontContent(),
    getPreorderDateOptions(),
  ]);

  return (
    <main>
      <JsonLd data={buildWebsiteJsonLd()} />
      <section className="relative mx-auto mt-4 max-w-6xl overflow-hidden rounded-xl px-6 sm:mt-[30px] sm:px-12 ">
        <h1 className="my-2 text-[25px] font-bold leading-relaxed sm:text-[38px] w-fit mx-auto">
          {content.welcomeMessage}
        </h1>
        <p className="mb-5 mt-0 max-w-[490px] text-sm text-[#725e56] sm:text-base w-fit mx-auto">
          {content.welcomeParagraph}
        </p>
      </section>
      <section className="mx-auto w-[calc(100%-2rem)] max-w-6xl pt-4 sm:pt-6">
        <OrderModeSelector
          todayDate={cairoBusinessDate()}
          preorderDates={preorderDates}
        />
      </section>
      <section
        className="mx-auto w-[calc(100%-2rem)] max-w-6xl pb-7 pt-7 sm:pb-9 sm:pt-[37px]"
        id="donuts"
      >
        <div className="mb-4 flex flex-col items-start gap-1 sm:mb-[22px] sm:flex-row sm:items-end sm:justify-between sm:gap-5">
          <div>
            <p className="m-0 text-[13px] font-semibold text-brand">
              اختار اللي بتحبه
            </p>
            <h2 className="mb-0 mt-1 text-[23px] font-bold sm:text-[26px]">
              الدونات بتاعتنا
            </h2>
          </div>
          <p className="m-0 text-sm text-muted">كل قطعة بتتعمل طازة علشانك.</p>
        </div>
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductGrid listName="الدونات بتاعتنا" limit={10} />
        </Suspense>
        <div className="mt-6 flex justify-center">
          <Link
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-hover"
            href="/filled-donuts"
          >
            شوف كل الدوناتس
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
