import { cairoBusinessDate } from "./order-mode";

/** today + the next two days only */
export const ORDER_DAY_OFFSETS = [0, 1, 2] as const;

export type PreorderDateOption = {
  value: string;
  label: string;
  shortLabel: string;
};

/** Server-side helper: three selectable days, labelled by weekday name. */
export function getPreorderDateOptions(): PreorderDateOption[] {
  return ORDER_DAY_OFFSETS.map((days) => {
    const value = cairoBusinessDate(days);
    const date = new Date(`${value}T12:00:00Z`);
    const label = new Intl.DateTimeFormat("ar-EG", {
      weekday: "long",
      timeZone: "UTC",
    }).format(date);
    return { value, label, shortLabel: label };
  });
}

export function daysBetweenCairoDates(from: string, to: string): number {
  const parse = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86400000);
}
