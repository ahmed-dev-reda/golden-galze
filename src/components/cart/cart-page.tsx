"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { type PreorderDateOption } from "@/lib/order/preorder-dates";
import { OrderModeSelector } from "@/components/welcome/buttons";
import { CartPageSkeleton } from "@/components/cart/cart-page-skeleton";
import { Reveal } from "@/components/motion/reveal";
import {
  MAX_CART_QUANTITY,
  selectCartItemCount,
  selectCartSubtotal,
  useCartStore,
} from "@/store/cart-store";

export function CartPage({
  todayDate,
  preorderDates,
}: {
  todayDate: string;
  preorderDates: PreorderDateOption[];
}) {
  const items = useCartStore((state) => state.items);
  const mode = useCartStore((state) => state.mode);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const itemCount = useCartStore(selectCartItemCount);
  const subtotal = useCartStore(selectCartSubtotal);
  const increaseItem = useCartStore((state) => state.increaseItem);
  const decreaseItem = useCartStore((state) => state.decreaseItem);
  const clearCart = useCartStore((state) => state.clearCart);

  // A cart saved on a previous day can hold more than today's stock.
  useEffect(() => {
    if (!hasHydrated || mode !== "today") return;
    for (const item of items) {
      if (item.stockLimit !== null && item.quantity > item.stockLimit) {
        if (item.stockLimit < 1) removeItem(item.id);
        else updateQuantity(item.id, item.stockLimit);
      }
    }
  }, [hasHydrated, items, mode, removeItem, updateQuantity]);

  if (!hasHydrated) {
    return <CartPageSkeleton />;
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-10">
        <Reveal className="mx-auto max-w-xl rounded-xl border border-line bg-white px-5 py-10 text-center">
          <div
            className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand-light text-3xl text-brand"
            aria-hidden="true"
          >
            ♡
          </div>
          <h1 className="my-2 text-2xl font-bold">السلة لسه فاضية</h1>
          <p className="mb-5 text-muted">
            اختار الدونات اللي بتحبها وضيفها للسلة.
          </p>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
            href="/"
          >
            تسوق الدونات
          </Link>
        </Reveal>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[58vh] w-[calc(100%-2rem)] max-w-5xl py-7 sm:py-10">
      <OrderModeSelector
        compact
        className="mb-4"
        todayDate={todayDate}
        preorderDates={preorderDates}
      />
      
      <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mb-1 text-[27px] font-bold">سلة المشتريات</h1>
          <p className="m-0 text-sm text-muted" aria-live="polite">
            {itemCount} قطعة في السلة
          </p>
        </div>
        <button
          className="cursor-pointer rounded-md border-0 bg-transparent px-2 py-2 text-sm text-[#9b4255] hover:bg-brand-light"
          type="button"
          onClick={clearCart}
        >
          إفراغ السلة
        </button>
      </Reveal>

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_.8fr]">
        <div className="grid gap-3">
          {items.map((item, index) => (
            <Reveal
              as="article"
              className="grid grid-cols-[65px_minmax(0,1fr)] items-center gap-2.5 rounded-[10px] border border-line bg-white p-3 sm:grid-cols-[86px_minmax(0,1fr)_auto] sm:gap-4"
              delay={Math.min(index, 8) * 0.04}
              key={item.id}
            >
              <div className="relative size-[65px] overflow-hidden rounded-md bg-[#f9f4f0] sm:h-[76px] sm:w-[86px]">
                {item.image_url ? (
                  <Image
                    className="object-cover"
                    src={item.image_url}
                    alt={`${item.name} — دونات من جولدن جليز دونات`}
                    fill
                    sizes="86px"
                  />
                ) : (
                  <div
                    className="grid h-full place-items-center text-3xl text-brand-accent"
                    aria-hidden="true"
                  >
                    ✿
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="mb-1 mt-0 truncate text-[15px] font-semibold">
                  {item.name}
                </h2>
                <p className="m-0 text-[13px] text-muted">
                  سعر القطعة: {item.price} ج.م
                </p>
                <p className="mb-0 mt-1 text-[13px] font-semibold text-brand">
                  الإجمالي:{" "}
                  <span
                    key={item.quantity}
                    className="inline-block motion-safe:animate-[qty-pop_0.3s_ease-out]"
                  >
                    {item.price * item.quantity} ج.م
                  </span>
                </p>
              </div>
              <div className="col-start-2 flex items-center justify-between gap-3 sm:col-start-auto">
                <div
                  className="flex h-[35px] items-center gap-2 rounded-md border border-line px-1.5"
                  aria-label={`كمية ${item.name}`}
                >
                  <button
                    className="h-7 w-5 cursor-pointer border-0 bg-transparent text-xl text-warm transition-transform duration-150 active:scale-75 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 motion-reduce:active:scale-100"
                    type="button"
                    aria-label="قلل الكمية"
                    disabled={item.quantity <= 1}
                    onClick={() => decreaseItem(item.id)}
                  >
                    −
                  </button>
                  <span
                    key={item.quantity}
                    className="inline-block min-w-4 text-center text-[13px] motion-safe:animate-[qty-pop_0.3s_ease-out]"
                  >
                    {item.quantity}
                  </span>
                  <button
                    className="h-7 w-5 cursor-pointer border-0 bg-transparent text-xl text-warm transition-transform duration-150 active:scale-75 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 motion-reduce:active:scale-100"
                    type="button"
                    aria-label="زود الكمية"
                    disabled={
                      item.quantity >=
                      (mode === "today" ? item.stockLimit ?? 0 : MAX_CART_QUANTITY)
                    }
                    onClick={() => increaseItem(item.id)}
                  >
                    +
                  </button>
                </div>
                <button
                  className="cursor-pointer border-0 bg-transparent p-1 text-xs text-[#9b4255] hover:underline"
                  type="button"
                  onClick={() => removeItem(item.id)}
                >
                  حذف
                </button>
              </div>
            </Reveal>
          ))}
          <Link
            className="inline-flex min-h-10 items-center justify-center justify-self-start rounded-lg bg-soft-surface px-4 font-semibold text-warm"
            href="/"
          >
            كمّل تسوق
          </Link>
        </div>

        <Reveal
          as="aside"
          delay={0.08}
          className="rounded-[10px] border border-line bg-white p-5"
        >
          <h2 className="mb-4 mt-0 text-[17px] font-semibold">ملخص الطلب</h2>
          <div className="my-3 flex justify-between gap-3 text-sm text-muted">
            <span>عدد القطع</span>
            <span>{itemCount}</span>
          </div>
          <div className="my-3 flex justify-between gap-3 text-sm text-muted">
            <span>التوصيل</span>
            <span>بيتحدد حسب العنوان</span>
          </div>
          <div
            className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-base font-bold"
            aria-live="polite"
          >
            <span>المجموع الفرعي</span>
            <span
              key={subtotal}
              className="inline-block motion-safe:animate-[qty-pop_0.3s_ease-out]"
            >
              {subtotal} ج.م
            </span>
          </div>
          <Link
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
            href="/checkout"
          >
            كمّل الطلب
          </Link>
        </Reveal>
      </div>
    </main>
  );
}
