import { productName } from "@/lib/settings/format";
import {
  SERVICE_AREAS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_NAME_EN,
  SITE_URL,
} from "./site";
import type { Donut } from "@/lib/types";

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#store`,
    name: SITE_NAME,
    alternateName: SITE_NAME_EN,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    image: `${SITE_URL}/logo.png`,
    description: SITE_DESCRIPTION,
    currenciesAccepted: "EGP",
    paymentAccepted: "الدفع عند الاستلام، إنستاباي",
    areaServed: SERVICE_AREAS.map((name) => ({ "@type": "Place", name })),
  };
}

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: SITE_NAME_EN,
    url: SITE_URL,
    inLanguage: "ar",
    publisher: { "@id": `${SITE_URL}/#store` },
  };
}

type BreadcrumbItem = {
  name: string;
  url: string;
};

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

type ItemListInput = {
  url: string;
  name: string;
  donuts: Donut[];
};

/**
 * ItemList/Product markup for a real product listing. There are no product
 * detail routes, so each Offer points at the listing page where the item can
 * actually be ordered.
 */
export function buildItemListJsonLd({ url, name, donuts }: ItemListInput) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: donuts.length,
    itemListElement: donuts.map((donut, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: productName(donut.name),
        sku: donut.id,
        image: donut.imageUrl ?? undefined,
        description: `${productName(donut.name)} — ${donut.category} طازة من ${SITE_NAME}.`,
        category: donut.category,
        offers: {
          "@type": "Offer",
          price: donut.price,
          priceCurrency: "EGP",
          availability: donut.isAvailable
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          url,
          seller: { "@id": `${SITE_URL}/#store` },
        },
      },
    })),
  };
}
