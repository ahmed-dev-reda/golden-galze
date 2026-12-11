import type { Donut } from "@/lib/types";

import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { ProductCard } from "./product-card";
import { HeartIcon } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { buildItemListJsonLd } from "@/lib/seo/structured-data";
import { SITE_URL } from "@/lib/seo/site";
import { Reveal } from "@/components/motion/reveal";

type DonutRow = {
  id: string;
  name: string;
  image_url: string | null;
  price: number;
  discount_price?: number | string | null;
  is_available: boolean;
  category: string;
  created_at: string;
  today_stock?: number | string | null;
};

const columns =
  "id, name, image_url, price, discount_price, is_available, category, created_at, today_stock";

function mapDonuts(data: DonutRow[]): Donut[] {
  return data.map((donut) => {
    const raw = donut.today_stock;
    const parsed = raw === null || raw === undefined ? null : Number(raw);
    const rawDiscount = donut.discount_price;
    const discount =
      rawDiscount === null || rawDiscount === undefined
        ? null
        : Number(rawDiscount);
    const price = Number(donut.price);
    const validDiscount =
      discount !== null &&
      Number.isFinite(discount) &&
      discount > 0 &&
      discount < price;
    return {
      id: donut.id,
      name: donut.name,
      imageUrl: donut.image_url,
      price,
      discountPrice: validDiscount ? discount : null,
      isAvailable: donut.is_available,
      category: donut.category,
      createdAt: donut.created_at,
      // today_stock is numeric in Supabase; NULL means no stock available.
      todayStock: parsed === null || !Number.isFinite(parsed) ? null : parsed,
    };
  });
}
export const DONUT_CATEGORIES = {
  filled: "دونات محشي",
  mini: "ميني دونات",
} as const;

/** رسالة القسم الفارغ لكل نوع دونات (المفتاح هو قيمة donuts.category). */
export const DONUT_CATEGORY_EMPTY_MESSAGES: Record<string, string> = {
  [DONUT_CATEGORIES.filled]: "مفيش دونات محشي دلوقتي",
  [DONUT_CATEGORIES.mini]: "مفيش ميني دونات حاليًا",
};

export async function ProductGrid({
  category,
  limit,
  listUrl = SITE_URL,
  listName = "الدونات بتاعتنا",
}: {
  category?: string;
  /** Maximum number of donuts to render (used by the home page teaser). */
  limit?: number;
  listUrl?: string;
  listName?: string;
}) {
  await connection();
  const supabase = await createClient();
  let query = supabase
    .from("donuts")
    .select(columns)
    .eq("is_available", true)
    .order("created_at", { ascending: false });

  if (category) query = query.eq("category", category);
  if (limit && limit > 0) query = query.limit(limit);

  const { data, error } = await query;
  if (error) {
    throw new Error("تعذر تحميل الدونات. حاول مرة تانية بعد شوية.");
  }

  const donuts = mapDonuts(data as DonutRow[]);
  const emptyMessage = category
    ? DONUT_CATEGORY_EMPTY_MESSAGES[category]
    : undefined;

  if (donuts.length === 0) {
    return (
      <Reveal className="rounded-xl border border-dashed border-[#e6d9d1] px-5 py-14 text-center">
        <HeartIcon size={20} className="w-fit mx-auto text-brand-accent" />

        <h3 className="mb-2 mt-2 text-lg font-semibold">
          {emptyMessage ?? "مفيش منتجات متاحة دلوقتي"}
        </h3>
        <p className="m-0 text-sm text-muted">
          تابعنا، هنضيف منتجات جديدة قريب.
        </p>
      </Reveal>
    );
  }

  return (
    <>
      <JsonLd
        data={buildItemListJsonLd({
          url: listUrl,
          name: listName,
          donuts,
        })}
      />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4 lg:gap-5">
        {donuts.map((donut, index) => (
          <Reveal
            key={donut.id}
            delay={Math.min(index, 8) * 0.05}
            className="flex min-w-0"
          >
            <ProductCard donut={donut} index={index} />
          </Reveal>
        ))}
      </div>
    </>
  );
}
