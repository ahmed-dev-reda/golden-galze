import { cairoBusinessDate } from "./order-mode";

/** tomorrow + the day after only (today is handled as same-day delivery) */
export const ORDER_DAY_OFFSETS = [1, 2] as const;

export type PreorderDateOption = {
  value: string;
  /** Weekday only; used to match the admin working days. */
  label: string;
  shortLabel: string;
  /** Relative name shown on the booking button: بكرة / بعد بكرة. */
  relativeLabel: string;
  /** Full button text: relative name, weekday and date. */
  displayLabel: string;
};

/**
 * Arabic weekdays using the exact spellings stored by the admin working-day
 * settings (`WORKING_DAY_OPTIONS`). Deriving the labels from `Intl` produced
 * "الاثنين" while the dashboard stores "الإثنين", which silently removed Monday
 * from the booking dates on Sundays.
 */
const ARABIC_WEEKDAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
] as const;

/** Arabic weekday label for a Cairo business date (YYYY-MM-DD). */
export function arabicWeekdayLabel(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  return ARABIC_WEEKDAYS[date.getUTCDay()];
}

/** Arabic day and month label with Latin digits, e.g. "5 ديسمبر". */
export function arabicDateLabel(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export function buildPreorderDateOption(days: number): PreorderDateOption {
  const value = cairoBusinessDate(days);
  const label = arabicWeekdayLabel(value);
  const dateLabel = arabicDateLabel(value);
  const relativeLabel =
    days === 1 ? "حجز بكرة" : days === 2 ? "بعد بكرة" : label;
  const displayLabel = `${relativeLabel} — ${label} ${dateLabel}`;
  return {
    value,
    label,
    shortLabel: label,
    relativeLabel,
    displayLabel,
  };
}

export function daysBetweenCairoDates(from: string, to: string): number {
  const parse = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86400000);
}
