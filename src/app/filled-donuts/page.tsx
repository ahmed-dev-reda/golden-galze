import type { Metadata } from "next";
import { CategoryPage } from "@/components/products/category-page";

import { buildPageMetadata } from "@/lib/seo/seo";
import { Reveal } from "@/components/motion/reveal";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DONUT_CATEGORIES } from "@/components/products/product-grid";

export const metadata: Metadata = buildPageMetadata({
  title: "دونات محشي طازة | جولدن جليز دونات",
  description:
    "اختار من نكهات الدونات المحشي الطازة زي اللوتس والتوت والفستق والنوتيلا، واطلبها أونلاين مع توصيل في العصافرة وسيدي بشر.",
  path: "/filled-donuts",
});

export default function FilledDonutsPage() {
  return (
    <>
      <CategoryPage
        category={DONUT_CATEGORIES.filled}
        title="الدونات المحشية"
        description="دونات محشي طازة بنكهات مختلفة زي اللوتس والتوت والفستق والنوتيلا. اختار نكهتك المفضلة واطلبها أونلاين."
        path="/filled-donuts"
      />
      <Reveal className="my-6 flex justify-center flex-col items-center gap-2 sm:my-10">
        <p>محتار تطلب ايه؟</p>
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-hover"
          href="/mini-donuts"
        >
          شوف الميني دونات
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
      </Reveal>
    </>
  );
}
