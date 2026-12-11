"use client";

import Image from "next/image";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check, Minus, Plus, ShoppingCart, X } from "lucide-react";
import type { Donut } from "@/lib/types";
import { cn } from "@/lib/utils";
import { activePrice, hasActiveDiscount } from "@/lib/pricing";

const overlayClass =
  "fixed inset-0 z-[100] flex animate-[overlay-in_0.2s_ease-out] items-end justify-center bg-[#1b110d]/60 backdrop-blur-[2px] sm:items-center sm:p-4";

const panelClass =
  "relative flex max-h-[92vh] w-full max-w-md animate-[modal-panel-in_0.25s_ease-out] flex-col overflow-y-auto rounded-t-[22px] bg-white shadow-[0_24px_60px_-12px_rgba(27,17,13,0.45)] sm:rounded-[22px]";

const closeButtonClass =
  "absolute left-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm ring-1 ring-black/5 backdrop-blur transition-colors hover:bg-white hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const stepperButtonClass =
  "flex size-9 items-center justify-center rounded-full text-warm transition-[color,background-color,transform] duration-150 hover:bg-brand-light active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 disabled:hover:bg-transparent motion-reduce:active:scale-100";

const addButtonClass =
  "flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white transition-[transform,background-color] duration-200 hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:active:scale-100";

type ProductDetailsModalProps = {
  donut: Donut;
  open: boolean;
  onClose: () => void;
  quantity: number;
  maxQuantity: number;
  soldOut: boolean;
  stockLabel: string;
  isAdded: boolean;
  canAdd: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  onAddToCart: () => void;
};

export function ProductDetailsModal({
  donut,
  open,
  onClose,
  quantity,
  maxQuantity,
  soldOut,
  stockLabel,
  isAdded,
  canAdd,
  onDecrease,
  onIncrease,
  onAddToCart,
}: ProductDetailsModalProps) {
  const discounted = hasActiveDiscount(donut);
  const price = activePrice(donut);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className={overlayClass} onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`donut-details-title-${donut.id}`}
        onClick={(event) => event.stopPropagation()}
        className={panelClass}
      >
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-[#f9f4f0]">
          {donut.imageUrl ? (
            <Image
              src={donut.imageUrl}
              alt={`${donut.name} — ${donut.category} من جولدن جليز دونات`}
              fill
              sizes="(max-width: 640px) 100vw, 448px"
              className="object-cover"
              priority
            />
          ) : (
            <div
              className="grid h-full place-items-center text-6xl text-[#dea6a5]"
              aria-hidden="true"
            >
              ✿
            </div>
          )}

          {soldOut && (
            <span className="absolute right-3 top-3 rounded-md bg-[#9b2939] px-2 py-1 text-[11px] font-bold text-white">
              نفدت الكمية
            </span>
          )}

          {discounted && (
            <span className="absolute right-3 bottom-3 rounded-md bg-brand px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              خصم
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            autoFocus
            className={closeButtonClass}
            aria-label="إغلاق التفاصيل"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col items-center px-4 pb-5 pt-4 text-center sm:px-5">
          <span className="text-[11px] font-medium text-muted">
            {donut.category}
          </span>

          <h2
            id={`donut-details-title-${donut.id}`}
            className="m-0 mt-1 text-lg font-bold text-ink"
          >
            {donut.name}
          </h2>

          <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1">
            <span className="text-base font-bold text-brand">{price} ج.م</span>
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
          >
            {stockLabel}
          </p>

          <div className="mt-4 flex w-full items-center gap-3">
            <div
              className="flex h-11 items-center rounded-full border border-line px-1"
              aria-label="اختار الكمية"
            >
              <button
                type="button"
                onClick={onDecrease}
                disabled={quantity <= 1 || soldOut}
                className={stepperButtonClass}
                aria-label="قلل الكمية"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>

              <span
                key={quantity}
                className="inline-block min-w-7 text-center text-sm font-semibold tabular-nums text-ink motion-safe:animate-[qty-pop_0.3s_ease-out]"
              >
                {quantity}
              </span>

              <button
                type="button"
                onClick={onIncrease}
                disabled={quantity >= maxQuantity || soldOut}
                className={stepperButtonClass}
                aria-label="زود الكمية"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onAddToCart}
              disabled={!canAdd}
              className={cn(
                addButtonClass,
                isAdded && "motion-safe:animate-[add-success_0.45s_ease-out]",
              )}
            >
              {isAdded ? (
                <Check
                  className="size-4 motion-safe:animate-[check-in_0.3s_ease-out]"
                  aria-hidden="true"
                />
              ) : (
                <ShoppingCart className="size-4" aria-hidden="true" />
              )}
              {isAdded
                ? "تمت الإضافة"
                : soldOut
                  ? "نفدت الكمية"
                  : "أضف إلى السلة"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
