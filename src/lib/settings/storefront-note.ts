import "server-only";

import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";

/**
 * The admin dashboard saves an optional store-wide note. It is read through its
 * own RPC so the storefront never needs access to the whole settings row. If the
 * RPC or its column is missing, the storefront simply hides the note.
 */
export async function getStorefrontNote(): Promise<string> {
  try {
    await connection();
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_storefront_note");
    return typeof data === "string" ? data.trim() : "";
  } catch {
    return "";
  }
}
