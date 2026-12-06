import type { Metadata } from "next";
import { CategoryPage } from "@/components/products/category-page";
import { DONUT_CATEGORIES } from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "دونات محشي طازة | جولدن جليز دونات",
  description:
    "اختار من نكهات الدونات المحشي الطازة زي اللوتس والتوت والفستق والنوتيلا، واطلبها أونلاين مع توصيل في العصافرة وسيدي بشر.",
  path: "/filled-donuts",
});

export default function FilledDonutsPage() {
  return (
    <CategoryPage
      category={DONUT_CATEGORIES.filled}
      title="الدونات المحشية"
      description="دونات محشي طازة بنكهات مختلفة زي اللوتس والتوت والفستق والنوتيلا. اختار نكهتك المفضلة واطلبها أونلاين."
      path="/filled-donuts"
    />
  );
}
