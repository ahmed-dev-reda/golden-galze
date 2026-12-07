import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[#eee5df]", className)} />;
}

/** Placeholder that mirrors the order-mode card on the home and category pages. */
export function OrderModeSkeleton({ className }: { className?: string }) {
  return (
    <section
      className={cn(
        "rounded-xl border border-line bg-white p-4 sm:p-5",
        className,
      )}
      aria-hidden="true"
    >
      <Skeleton className="h-5 w-44" />
      <Skeleton className="mt-2 h-3.5 w-full max-w-72" />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col gap-2 rounded-lg border border-line p-4"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        ))}
      </div>
    </section>
  );
}
