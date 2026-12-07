import { ProductGridSkeleton } from "@/components/products/product-skeleton-grid";
import { OrderModeSkeleton } from "@/components/welcome/order-mode-skeleton";
import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[#eee5df]", className)} />;
}

/** Category page placeholder: header, order mode, then the donut grid. */
export function CategoryPageSkeleton() {
  return (
    <main
      className="mx-auto min-h-[55vh] w-[calc(100%-2rem)] max-w-6xl py-7 sm:py-10"
      role="status"
      aria-label="جارٍ تحميل الدونات"
    >
      <span className="sr-only">جارٍ تحميل الدونات...</span>

      <header className="mb-6">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="mb-1 mt-2 h-8 w-52 sm:h-9" />
        <Skeleton className="mt-2 h-4 w-full max-w-72" />
      </header>

      <OrderModeSkeleton className="mb-5" />

      <ProductGridSkeleton />
    </main>
  );
}
