import type { Metadata } from "next";
import { OrderModeSelector } from "@/components/welcome/buttons";
import { HomePageSkeleton } from "@/components/welcome/home-page-skeleton";
import { cairoBusinessDate } from "@/lib/order-mode";
import { ProductGrid } from "@/components/products/product-grid";
import { ProductGridSkeleton } from "@/components/products/product-skeleton-grid";
import { Suspense } from "react";
import { connection } from "next/server";
import { getPreorderDateOptions } from "@/lib/preorder-dates-server";
import { JsonLd } from "@/components/seo/json-ld";
import { buildWebsiteJsonLd } from "@/lib/structured-data";
import { buildPageMetadata } from "@/lib/seo";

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
  return (
    <main>
      <JsonLd data={buildWebsiteJsonLd()} />
      <section className="relative mx-auto mt-4 max-w-6xl overflow-hidden rounded-xl px-6 sm:mt-[30px] sm:px-12 ">
        <h1 className="my-2 text-[25px] font-bold leading-relaxed sm:text-[38px] w-fit mx-auto">
          دونات طازة معمول بحب من جولدن جليز
        </h1>
        <p className="mb-5 mt-0 max-w-[490px] text-sm text-[#725e56] sm:text-base w-fit mx-auto">
          اطلب دونات محشي أو ميني دونات طازة أونلاين، وتوصيل لحد باب البيت في
          العصافرة وسيدي بشر.
        </p>
      </section>
      <section className="mx-auto w-[calc(100%-2rem)] max-w-6xl pt-4 sm:pt-6">
        <OrderModeSelector
          todayDate={cairoBusinessDate()}
          preorderDates={await getPreorderDateOptions()}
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
          <ProductGrid listName="الدونات بتاعتنا" />
        </Suspense>
      </section>
      <section className="mx-auto w-[calc(100%-2rem)] max-w-6xl pb-12 sm:pb-[75px]">
        <div className="rounded-xl border border-line bg-white p-5 sm:p-7">
          <h2 className="mb-2 mt-0 text-[20px] font-bold sm:text-[23px]">
            طلب دونات أونلاين مع توصيل
          </h2>
          <p className="m-0 text-sm leading-7 text-muted">
            من جولدن جليز دونات تقدر تختار الدونات المحشي أو الميني دونات، تحدد
            الكمية، وتكمل طلبك أونلاين في دقايق. بنجهز الطلب طازة وبنسلمه في
            العصافرة وسيدي بشر.
          </p>
          <p className="mb-0 mt-3 text-sm leading-7 text-muted">
            لو محتاج تعرف النكهات المتاحة أو مواعيد التوصيل، كلمنا على واتساب
            وهنساعدك تختار طلبك.
          </p>
        </div>
      </section>
    </main>
  );
}
