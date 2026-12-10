import Image from "next/image";
import Link from "next/link";
import type { CartItem } from "@/store/cart-store";
import { CheckoutCollapsibleCard } from "./checkout-collapsible-card";

type CheckoutOrderSummaryProps = {
  items: CartItem[];
  hasHydrated: boolean;
  subtotal: number;
  deliveryFee: number;
  freeDelivery?: boolean;
  city: string | undefined;
  total: number;
};

/** Cart contents and totals shown beside the checkout form. */
export function CheckoutOrderSummary({
  items,
  hasHydrated,
  subtotal,
  deliveryFee,
  freeDelivery = false,
  city,
  total,
}: CheckoutOrderSummaryProps) {
  return (
    <CheckoutCollapsibleCard title="ملخص طلبك" variant="summary" as="aside">
      {!hasHydrated ? (
        <p className="text-sm text-muted">جارٍ استرجاع محتويات السلة...</p>
      ) : items.length === 0 ? (
        <div className="text-sm text-muted">
          <p>لا توجد منتجات في السلة.</p>
          <Link className="font-semibold text-brand hover:underline" href="/">
            اختار الدونات اللي بتحبها
          </Link>
        </div>
      ) : (
        <>
          <ul className="m-0 list-none space-y-3 p-0">
            {items.map((item) => (
              <li
                className="flex items-center gap-3 text-sm"
                key={item.id}
              >
                {item.image_url && (
                  <Image
                    src={item.image_url}
                    alt={item.name}
                    width={40}
                    height={40}
                    className="size-10 shrink-0 rounded-md object-cover"
                  />
                )}
                <div className="flex flex-1 items-center justify-between gap-3">
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span className="shrink-0">
                    {item.price * item.quantity} ج.م
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-sm">
            <span>المنتجات</span>
            <span>{subtotal} ج.م</span>
          </div>
          <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-sm">
            <span>التوصيل</span>
            <span>
              {!city ? "—" : freeDelivery ? "مجانًا 🎉" : `${deliveryFee} ج.م`}
            </span>
          </div>
          <div className="my-3 flex justify-between gap-3 border-t border-line pt-3 text-base font-bold">
            <span>الإجمالي</span>
            <span>{total} ج.م</span>
          </div>
        </>
      )}
      <Link
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-soft-surface px-5 font-semibold text-warm"
        href="/cart"
      >
        تعديل السلة
      </Link>
    </CheckoutCollapsibleCard>
  );
}
