import "server-only";

import { createClient } from "@/utils/supabase/server";
import {
  buildPreorderDateOption,
  ORDER_DAY_OFFSETS,
  type PreorderDateOption,
} from "./preorder-dates";
import { parseStorefrontSettings } from "./storefront-settings";

/**
 * Only weekdays enabled in the admin settings appear as booking options,
 * and configured holidays are excluded. Server-side, so the client cannot
 * choose a disabled date.
 */
export async function getPreorderDateOptions(): Promise<PreorderDateOption[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_storefront_settings");
  const settings = parseStorefrontSettings(data);

  const workingDays = settings?.workingDays ?? [];
  const holidays = settings?.holidays ?? [];

  return ORDER_DAY_OFFSETS.map((days) =>
    buildPreorderDateOption(days),
  ).filter(
    (option) =>
      workingDays.includes(option.label) && !holidays.includes(option.value),
  );
}
