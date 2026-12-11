/**
 * Delivery areas come from `get_storefront_settings` as a flat string list.
 * Each key is stored as "المحافظة — المنطقة" so the admin can group areas under
 * governorates without a database migration. Older keys have no separator and
 * fall back to the default governorate.
 */
export const DELIVERY_AREA_SEPARATOR = " — ";

export const DEFAULT_DELIVERY_GOVERNORATE = "الإسكندرية";

export type DeliveryAreaOption = {
  /** Stored key used for `city` and the fee lookup. */
  key: string;
  /** Label shown to the customer. */
  name: string;
};

export type DeliveryGovernorateOption = {
  name: string;
  areas: DeliveryAreaOption[];
};

export function parseDeliveryAreaKey(value: string): {
  governorate: string;
  area: string;
} {
  const key = value.trim();
  const separatorIndex = key.indexOf(DELIVERY_AREA_SEPARATOR);
  if (separatorIndex === -1) {
    return { governorate: DEFAULT_DELIVERY_GOVERNORATE, area: key };
  }

  const governorate = key.slice(0, separatorIndex).trim();
  const area = key.slice(separatorIndex + DELIVERY_AREA_SEPARATOR.length).trim();
  return {
    governorate: governorate || DEFAULT_DELIVERY_GOVERNORATE,
    area: area || key,
  };
}

export function groupDeliveryAreas(
  keys: readonly string[],
): DeliveryGovernorateOption[] {
  const groups = new Map<string, DeliveryAreaOption[]>();

  for (const key of keys) {
    const { governorate, area } = parseDeliveryAreaKey(key);
    const group = groups.get(governorate) ?? [];
    group.push({ key, name: area || key });
    groups.set(governorate, group);
  }

  return [...groups].map(([name, areas]) => ({ name, areas }));
}
