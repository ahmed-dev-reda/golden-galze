"use client";

import { cn } from "@/lib/utils";

const cardClass =
  "flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(52,37,31,0.05),0_10px_26px_-18px_rgba(52,37,31,0.4)] ring-1 ring-black/3";

const infoClass =
  "flex min-h-[176px] flex-1 flex-col items-center px-3 pb-3.5 pt-3";

function SkeletonItem({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-[#eee5df]", className)} />;
}

export function ProductCardSkeleton() {
  return (
    <article className={cardClass} aria-hidden="true">
      {/* Image */}
      <SkeletonItem className="aspect-square w-full rounded-none" />

      <div className={infoClass}>
        {/* Category */}
        <SkeletonItem className="h-2.5 w-16" />

        {/* Product name */}
        <SkeletonItem className="mt-2 h-4 w-3/4" />

        {/* Price */}
        <SkeletonItem className="mt-2 h-4 w-1/3" />

        {/* Stock */}
        <SkeletonItem className="mt-2 h-2.5 w-2/5" />

        {/* Quantity */}
        <SkeletonItem className="mt-2.5 h-9 w-full max-w-[136px] rounded-full" />
      </div>
    </article>
  );
}
