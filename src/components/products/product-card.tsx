"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Eye, Minus, Plus } from "lucide-react";
import type { Donut } from "@/lib/types";
import { cn } from "@/lib/utils";
import { activePrice, hasActiveDiscount } from "@/lib/pricing";
import { MAX_CART_QUANTITY, useCartStore } from "@/store/cart-store";
import { ProductDetailsModal } from "./product-details-modal";

const cardClass =
  "group relative flex w-full min-w-0 flex-col overflow-hidden rounded-[14px] bg-white shadow-[0_1px_2px_rgba(52,37,31,0.05),0_10px_26px_-18px_rgba(52,37,31,0.4)] ring-1 ring-black/3 duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_2px_6px_rgba(52,37,31,0.07),0_20px_38px_-18px_rgba(52,37,31,0.45)] transition-all";

const actionsClass =
  "absolute bottom-3 right-3 flex items-center gap-2 transition-[opacity,transform] duration-300 ease-out pointer-fine:pointer-events-none pointer-fine:translate-y-1 pointer-fine:opacity-0 pointer-fine:group-focus-within:pointer-events-auto pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:pointer-events-auto pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100";

const actionButtonClass =
  "flex size-10 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_10px_rgba(52,37,31,0.22)] ring-1 ring-black/10 transition-colors duration-200 hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-ink";

const stepperButtonClass =
  "flex size-9 items-center justify-center rounded-full text-warm transition-[color,background-color,transform] duration-150 hover:bg-brand-light active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 disabled:hover:bg-transparent motion-reduce:active:scale-100";

export function ProductCard({ donut, index }: { donut: Donut; index: number }) {
  const addItem = useCartStore((state) => state.addItem);
  const cartItem = useCartStore((state) =>
    state.items.find((item) => item.id === donut.id),
  );
  const increaseItem = useCartStore((state) => state.increaseItem);
  const decreaseItem = useCartStore((state) => state.decreaseItem);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const mode = useCartStore((state) => state.mode);

  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const discounted = hasActiveDiscount(donut);
  const price = activePrice(donut);

  const isToday = mode === "today";
  const todayLimit = Math.min(
    MAX_CART_QUANTITY,
    Math.max(0, Math.floor(donut.todayStock ?? 0)),
  );
  const maxQuantity = isToday ? todayLimit : MAX_CART_QUANTITY;
  const soldOut = isToday && maxQuantity < 1;
  const quantity = Math.min(
    cartItem?.quantity ?? selectedQuantity,
    Math.max(1, maxQuantity),
  );
  const stockLabel = isToday
    ? donut.todayStock === null
      ? "لا توجد كمية متاحة اليوم"
      : `الكمية المتاحة: ${todayLimit}`
    : "حجز مفتوح — متاح بأي كمية";

  function decreaseQuantity() {
    if (cartItem) {
      decreaseItem(donut.id);
      return;
    }
    setSelectedQuantity((current) => Math.max(1, current - 1));
  }

  function increaseQuantity() {
    if (cartItem) {
      increaseItem(donut.id);
      return;
    }
    setSelectedQuantity((current) => Math.min(maxQuantity, current + 1));
  }

  function handleAddToCart() {
    if (!hasHydrated || soldOut || isAdded) return;

    setIsAdded(true);
    addItem(
      {
        id: donut.id,
        name: donut.name,
        price,
        image_url: donut.imageUrl,
      },
      quantity,
      isToday ? todayLimit : null,
    );

    setTimeout(() => setIsAdded(false), 700);
  }

  return (
    <>
      <article className={cardClass}>
        <div className="relative aspect-square w-full overflow-hidden rounded-t-[14px] bg-[#f9f4f0]">
          {donut.imageUrl ? (
            <Image
              src={donut.imageUrl}
              alt={`${donut.name} — ${donut.category} من جولدن جليز دونات`}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="animate-[card-image-in_0.45s_ease-out] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              loading={index < 4 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "auto"}
            />
          ) : (
            <div
              className="grid h-full place-items-center text-5xl text-[#dea6a5]"
              aria-hidden="true"
            >
              ✿
            </div>
          )}

          {soldOut && (
            <span className="absolute right-2 top-2 z-10 rounded-md bg-[#9b2939] px-2 py-1 text-[11px] font-bold text-white">
              نفدت الكمية
            </span>
          )}

          {discounted && (
            <span className="absolute left-2 top-2 z-10 rounded-md bg-brand px-2 py-1 text-[11px] font-bold text-white shadow-sm">
              خصم
            </span>
          )}

          {/* Floating actions: always visible on mobile, revealed on hover/focus on desktop. */}
          <div className={actionsClass}>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className={actionButtonClass}
              aria-label={`عرض تفاصيل ${donut.name}`}
            >
              <Eye className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center px-3 pb-3.5 pt-3 text-center">
          <span className="text-[14px] font-medium text-muted">
            {donut.category}
          </span>

          <h3 className="m-0 mt-1 min-h-[2.6em] font-semibold text-lg text-ink sm:text-xl">
            {donut.name}
          </h3>

          <div className="mt-0.5 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5">
            <span className="text-lg font-bold text-brand">
              {price} ج.م
            </span>
            {discounted && (
              <span
                className="text-sm font-semibold text-muted line-through decoration-[#9b2939] decoration-2"
                aria-label={`السعر قبل الخصم ${donut.price} جنيه`}
              >
                {donut.price} ج.م
              </span>
            )}
          </div>

          <p
            className={cn(
              "m-0 mt-1 text-[12px] font-semibold",
              soldOut ? "text-[#9b2939]" : "text-brand/80",
            )}
            aria-live="polite"
          >
            {stockLabel}
          </p>

          <div
            className="mt-2.5 flex w-full max-w-[136px] items-center justify-between rounded-full border border-line bg-white px-1"
            aria-label="اختار الكمية"
          >
            <button
              type="button"
              onClick={decreaseQuantity}
              disabled={quantity <= 1 || soldOut}
              className={stepperButtonClass}
              aria-label="قلل الكمية"
            >
              <Minus className="size-3.5" aria-hidden="true" />
            </button>

            <span
              key={quantity}
              className="inline-block min-w-5 text-center text-[13px] font-semibold tabular-nums text-ink motion-safe:animate-[qty-pop_0.3s_ease-out]"
              aria-live="polite"
            >
              {quantity}
            </span>

            <button
              type="button"
              onClick={increaseQuantity}
              disabled={quantity >= maxQuantity || soldOut}
              className={stepperButtonClass}
              aria-label="زود الكمية"
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="relative mt-2.5 w-full max-w-[136px]">
            {isAdded && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 z-10 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white shadow-[0_4px_12px_rgba(52,37,31,0.25)] motion-safe:animate-[add-float-up_0.7s_ease-out] motion-reduce:hidden"
              >
                +{quantity}
              </span>
            )}
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!hasHydrated || soldOut}
              className={cn(
                "block w-full bg-brand px-3 py-1.5 text-sm font-semibold text-white",
                "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand",
                "transition-[transform,background-color] duration-200 hover:bg-brand-dark rounded-full",
                "motion-safe:active:scale-95 motion-reduce:active:scale-100",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                isAdded
                  ? "cursor-default motion-safe:animate-[add-success_0.45s_ease-out]"
                  : "cursor-pointer",
              )}
              aria-label={
                soldOut
                  ? "نفدت الكمية"
                  : isAdded
                    ? "تمت الإضافة إلى السلة"
                    : "أضف إلى السلة"
              }
            >
              {isAdded ? (
                <Check
                  className="mx-auto size-[18px] motion-safe:animate-[check-in_0.3s_ease-out]"
                  aria-hidden="true"
                />
              ) : (
                " اضافة الى السلة"
              )}
            </button>
          </div>
        </div>
      </article>

      <ProductDetailsModal
        donut={donut}
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        quantity={quantity}
        maxQuantity={maxQuantity}
        soldOut={soldOut}
        stockLabel={stockLabel}
        isAdded={isAdded}
        canAdd={hasHydrated && !soldOut}
        onDecrease={decreaseQuantity}
        onIncrease={increaseQuantity}
        onAddToCart={handleAddToCart}
      />
    </>
  );
}
