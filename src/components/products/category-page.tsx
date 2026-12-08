import { Suspense } from "react";
import Link from "next/link";
import { OrderModeSelector } from "@/components/welcome/buttons";
import { cairoBusinessDate } from "@/lib/order/order-mode";
import { ProductGrid } from "@/components/products/product-grid";
import { ProductGridSkeleton } from "./product-skeleton-grid";
import { CategoryPageSkeleton } from "./category-page-skeleton";
import { connection } from "next/server";
import { getPreorderDateOptions } from "@/lib/order/preorder-dates-server";
import { JsonLd } from "@/components/seo/json-ld";
import { buildBreadcrumbJsonLd } from "@/lib/seo/structured-data";
import { SITE_URL } from "@/lib/seo/site";
import { Reveal } from "@/components/motion/reveal";

export async function CategoryPage({
  category,
  title,
  description,
  path,
}: {
  category: string;
  title: string;
  description: string;
  path: string;
}) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <CategoryContent
        category={category}
        title={title}
        description={description}
        path={path}
      />
    </Suspense>
  );
}

async function CategoryContent({
  category,
  title,
  description,
  path,
}: {
  category: string;
  title: string;
  description: string;
  path: string;
}) {
  await connection();
  const pageUrl = `${SITE_URL}${path}`;

  return (
    <main className="mx-auto min-h-[55vh] w-[calc(100%-2rem)] max-w-6xl py-7 sm:py-10">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "الرئيسية", url: SITE_URL },
          { name: title, url: pageUrl },
        ])}
      />
      <Reveal>
        <nav aria-label="مسار التنقل" className="mb-4 text-xs text-muted">
          <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
            <li>
              <Link className="transition-colors hover:text-brand" href="/">
                الرئيسية
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-semibold text-ink">
              {title}
            </li>
          </ol>
        </nav>
      </Reveal>
      <Reveal delay={0.05} className="mb-6">
        <header>
          <h1 className="mb-1 mt-1 text-[26px] font-bold sm:text-[29px]">
            {title}
          </h1>
          <p className="m-0 text-sm text-muted">{description}</p>
        </header>
      </Reveal>
      <OrderModeSelector
        compact
        className="mb-5"
        todayDate={cairoBusinessDate()}
        preorderDates={await getPreorderDateOptions()}
      />
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid category={category} listUrl={pageUrl} listName={title} />
      </Suspense>
    </main>
  );
}
