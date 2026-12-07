import "server-only";

import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";

export type StorefrontContent = {
  welcomeMessage: string;
  welcomeParagraph: string;
};

/**
 * The welcome copy lives in its own RPC so the storefront can load it without
 * exposing the whole `store_settings` row. If the RPC or its columns are not
 * available yet, the storefront keeps the built-in copy instead of failing.
 */
export async function getStorefrontContent(): Promise<StorefrontContent> {
  try {
    await connection();
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_storefront_content");

    const record = data as Record<string, string>;

    return {
      welcomeMessage: record.welcomeMessage,
      welcomeParagraph: record.welcomeParagraph,
    };
  } catch {
    return {
      welcomeMessage: "نفسك في ايه؟",
      welcomeParagraph: "تقدر تطلب الدونات اللي بتحبها من هنا",
    };
  }
}
