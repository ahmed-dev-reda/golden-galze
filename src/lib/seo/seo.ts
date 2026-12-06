import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME } from "../seo/site";

type PageMetadataInput = {
  title: string;
  description: string;
  /** Route path, for example "/filled-donuts". Omit for noindex pages. */
  path?: string;
  /** Cart, checkout, and other private pages should not be indexed. */
  noIndex?: boolean;
};

/**
 * Builds consistent per-page metadata (canonical, Open Graph, and Twitter)
 * from a single title/description pair.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  noIndex = false,
}: PageMetadataInput): Metadata {
  return {
    title,
    description,
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: {
      type: "website",
      locale: "ar_EG",
      siteName: SITE_NAME,
      title,
      description,
      ...(path ? { url: path } : {}),
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
    ...(noIndex
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}
