import { ProductGridSkeleton } from "@/components/products/product-skeleton-grid";
import { OrderModeSkeleton } from "@/components/welcome/order-mode-skeleton";
import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[#eee5df]", className)} />;
}

/** Full home-page placeholder: hero, order mode, section header, products. */
export function HomePageSkeleton() {
  return (
    <main role="status" aria-label="جارٍ تحميل الصفحة الرئيسية">
      <span className="sr-only">جارٍ تحميل الصفحة الرئيسية...</span>

      <section className="relative mx-auto mt-4 max-w-6xl overflow-hidden rounded-xl px-6 sm:mt-[30px] sm:px-12">
        <Skeleton className="mx-auto my-2 h-8 w-64 sm:h-10 sm:w-96" />
        <Skeleton className="mx-auto mb-5 mt-3 h-4 w-72 sm:w-96" />
      </section>

      <section className="mx-auto w-[calc(100%-2rem)] max-w-6xl pt-4 sm:pt-6">
        <OrderModeSkeleton />
      </section>

      <section className="mx-auto w-[calc(100%-2rem)] max-w-6xl pb-12 pt-7 sm:pb-[75px] sm:pt-[37px]">
        <div className="mb-4 flex flex-col items-start gap-1 sm:mb-[22px] sm:flex-row sm:items-end sm:justify-between sm:gap-5">
          <div>
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="mt-2 h-7 w-40 sm:h-8" />
          </div>
          <Skeleton className="h-4 w-48" />
        </div>

        <ProductGridSkeleton />
      </section>
    </main>
  );
}
