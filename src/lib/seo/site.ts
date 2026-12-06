/**
 * Production URL confirmed from the live deployment and the repository
 * homepage. Keep the spelling exactly as-is (the domain uses "galze").
 */
export const SITE_URL = "https://www.golden-glaze-donuts.com/";

export const SITE_NAME = "جولدن جليز دونات";
export const SITE_NAME_EN = "Golden Glaze Donuts";

export const SITE_TITLE = "جولدن جليز دونات | نفسك في ايه النهاردة؟";

export const SITE_DESCRIPTION =
  "جولدن جليز دونات بيقدم دونات محشي وميني دونات طازة، مع طلب أونلاين وتوصيل في العصافرة وسيدي بشر.";

/**
 * The only delivery areas currently enabled in the storefront settings.
 * Update this list if the delivery areas change in the admin panel.
 */
export const SERVICE_AREAS = ["العصافرة", "سيدي بشر"] as const;

/** Dedicated 1200x630 social sharing card built from the brand logo. */
export const DEFAULT_OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "شعار جولدن جليز دونات",
};
