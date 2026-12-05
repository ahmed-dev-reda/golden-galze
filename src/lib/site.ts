/**
 * Production URL confirmed from the live deployment and the repository
 * homepage. Keep the spelling exactly as-is (the domain uses "galze").
 */
export const SITE_URL = "https://golden-galze.vercel.app";

export const SITE_NAME = "جولدن جليز دونات";
export const SITE_NAME_EN = "Golden Glaze Donuts";

export const SITE_TITLE = "جولدن جليز دونات | دونات طازة معمول بحب";

export const SITE_DESCRIPTION =
  "جولدن جليز دونات بيقدم دونات محشي وميني دونات طازة، مع طلب أونلاين وتوصيل في العصافرة وسيدي بشر.";

/**
 * The only delivery areas currently enabled in the storefront settings.
 * Update this list if the delivery areas change in the admin panel.
 */
export const SERVICE_AREAS = ["العصافرة", "سيدي بشر"] as const;

/** Existing brand asset (900x729) used for social sharing. */
export const DEFAULT_OG_IMAGE = {
  url: "/logo.png",
  width: 900,
  height: 729,
  alt: "شعار جولدن جليز دونات",
};
