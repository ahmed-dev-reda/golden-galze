import type { Donut } from "./types";

type PricedDonut = Pick<Donut, "price" | "discountPrice">;

/**
 * A discount is only active when it is a real number greater than zero and
 * strictly lower than the actual price. Anything else falls back to the actual
 * price so a bad row can never make a product free or more expensive.
 */
export function hasActiveDiscount(donut: PricedDonut): boolean {
  const { discountPrice } = donut;
  return (
    typeof discountPrice === "number" &&
    Number.isFinite(discountPrice) &&
    discountPrice > 0 &&
    discountPrice < donut.price
  );
}

/** The price the customer actually pays today. */
export function activePrice(donut: PricedDonut): number {
  return hasActiveDiscount(donut) ? (donut.discountPrice as number) : donut.price;
}
