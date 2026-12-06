import { safeInstapayPaymentLink } from "@/lib/settings/instapay";

export const WORKING_DAY_OPTIONS = [
  "السبت",
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
] as const;

export type StorefrontSettings = {
  orderingEnabled: boolean;
  closedMessage: string;
  deliveryAreas: string[];
  deliveryFee: number;
  deliveryFees: Record<string, number>;
  cashOnDeliveryEnabled: boolean;
  instapayEnabled: boolean;
  instapayAccount: string;
  instapayPaymentLink: string;
  whatsapp: string;
  workingDays: string[];
  holidays: string[];
  facebookUrl: string;
  tiktokUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function parseStorefrontSettings(
  value: unknown,
): StorefrontSettings | null {
  if (!isRecord(value)) return null;

  const {
    orderingEnabled,
    closedMessage,
    deliveryAreas,
    deliveryFee,
    deliveryFees,
    cashOnDeliveryEnabled,
    instapayEnabled,
    instapayAccount,
    whatsapp,
    workingDays,
    holidays,
    facebookUrl,
    tiktokUrl,
    instagramUrl,
    youtubeUrl,
  } = value;

  for (const url of [facebookUrl, tiktokUrl, instagramUrl, youtubeUrl]) {
    if (url !== undefined && typeof url !== "string") return null;
  }

  if (
    typeof orderingEnabled !== "boolean" ||
    typeof closedMessage !== "string" ||
    !Array.isArray(deliveryAreas) ||
    !deliveryAreas.every((area) => typeof area === "string") ||
    !isAmount(deliveryFee) ||
    !isRecord(deliveryFees) ||
    typeof cashOnDeliveryEnabled !== "boolean" ||
    typeof instapayEnabled !== "boolean" ||
    typeof instapayAccount !== "string" ||
    (whatsapp !== undefined && typeof whatsapp !== "string") ||
    (workingDays !== undefined &&
      (!Array.isArray(workingDays) ||
        !workingDays.every((day) => typeof day === "string"))) ||
    (holidays !== undefined &&
      (!Array.isArray(holidays) ||
        !holidays.every((date) => typeof date === "string")))
  ) {
    return null;
  }

  const parsedDeliveryFees: Record<string, number> = {};
  for (const [area, fee] of Object.entries(deliveryFees)) {
    if (!isAmount(fee)) return null;
    parsedDeliveryFees[area] = fee;
  }

  // The admin dashboard stores the number and the optional payment link in the
  // same `instapayAccount` value, separated by a newline.
  const [instapayAccountLine, ...instapayLinkParts] =
    instapayAccount.split(/\r?\n/);
  const instapayAccountValue = instapayAccountLine.trim();
  let instapayPaymentLink = instapayLinkParts.join("\n").trim();
  if (!instapayPaymentLink && safeInstapayPaymentLink(instapayAccountValue)) {
    // Older settings may store the payment link directly in the account field.
    instapayPaymentLink = instapayAccountValue;
  }

  return {
    orderingEnabled,
    closedMessage,
    deliveryAreas,
    deliveryFee,
    deliveryFees: parsedDeliveryFees,
    cashOnDeliveryEnabled,
    instapayEnabled,
    instapayAccount: instapayAccountValue,
    instapayPaymentLink,
    whatsapp: typeof whatsapp === "string" ? whatsapp : "",
    workingDays: Array.isArray(workingDays) ? workingDays : [],
    holidays: Array.isArray(holidays) ? holidays : [],
    facebookUrl: typeof facebookUrl === "string" ? facebookUrl : "",
    tiktokUrl: typeof tiktokUrl === "string" ? tiktokUrl : "",
    instagramUrl: typeof instagramUrl === "string" ? instagramUrl : "",
    youtubeUrl: typeof youtubeUrl === "string" ? youtubeUrl : "",
  };
}
