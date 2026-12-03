export const DONUT_CATEGORIES = {
  filled: "دونات محشي",
  mini: "ميني دونات",
} as const;

/** رسالة القسم الفارغ لكل نوع دونات (المفتاح هو قيمة donuts.category). */
export const DONUT_CATEGORY_EMPTY_MESSAGES: Record<string, string> = {
  [DONUT_CATEGORIES.filled]: "مفيش دونات محشي دلوقتي",
  [DONUT_CATEGORIES.mini]: "مفيش ميني دونات حاليًا",
};

