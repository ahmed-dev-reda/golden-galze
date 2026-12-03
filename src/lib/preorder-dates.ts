import { cairoBusinessDate } from "./order-mode";

/** tomorrow + the next two days only (today is handled as same-day delivery) */
export const ORDER_DAY_OFFSETS = [1, 2, 3] as const;

export type PreorderDateOption = {
  value: string;
  label: string;
  shortLabel: string;
};

/** Arabic weekday label for a Cairo business date (YYYY-MM-DD). */
export function arabicWeekdayLabel(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  return new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    timeZone: "UTC",
  }).format(date);
}

export function buildPreorderDateOption(days: number): PreorderDateOption {
  const value = cairoBusinessDate(days);
  const label = arabicWeekdayLabel(value);
  return { value, label, shortLabel: label };
}

export function daysBetweenCairoDates(from: string, to: string): number {
  const parse = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86400000);
}
