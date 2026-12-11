export type Donut = {
  id: string;
  name: string;
  imageUrl: string | null;
  /** The actual price before any discount. */
  price: number;
  /** Optional discounted price; null when the product has no discount. */
  discountPrice: number | null;
  isAvailable: boolean;
  category: string;
  createdAt: string;
  /** today_stock from Supabase (numeric). NULL means no stock available. */
  todayStock: number | null;
};
