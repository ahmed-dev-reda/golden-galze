import type { Metadata } from "next";
import { CategoryPage } from "@/components/products/category-page";
import { buildPageMetadata } from "@/lib/seo/seo";
import { DONUT_CATEGORIES } from "@/components/products/product-grid";

export const metadata: Metadata = buildPageMetadata({
  title: "ميني دونات طازة | جولدن جليز دونات",
  description:
    "ميني دونات طازة بحجم صغير مناسب للمشاركة والمناسبات، من جولدن جليز دونات مع توصيل في العصافرة وسيدي بشر.",
  path: "/mini-donuts",
});

export default function MiniDonutsPage() {
  return (
    <CategoryPage
      category={DONUT_CATEGORIES.mini}
      title="الميني دونات"
      description="لو محتار تختار ايه، الميني دونات هو الحل! اختار من تشكيلتنا المتنوعة واستمتع بأحلى طعم"
      path="/mini-donuts"
    />
  );
}
