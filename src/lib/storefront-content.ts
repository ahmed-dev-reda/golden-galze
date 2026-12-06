import "server-only";

import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const DEFAULT_WELCOME_MESSAGE = "من هنا";
export const DEFAULT_WELCOME_PARAGRAPH =
  "تقدر تحجز الدونتس اللي بتحبها لبكره 😊";

export type StorefrontContent = {
  welcomeMessage: string;
  welcomeParagraph: string;
};

const DEFAULT_CONTENT: StorefrontContent = {
  welcomeMessage: DEFAULT_WELCOME_MESSAGE,
  welcomeParagraph: DEFAULT_WELCOME_PARAGRAPH,
};

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * The welcome copy lives in its own RPC so the storefront can load it without
 * exposing the whole `store_settings` row. If the RPC or its columns are not
 * available yet, the storefront keeps the built-in copy instead of failing.
 */
export async function getStorefrontContent(): Promise<StorefrontContent> {
  try {
    await connection();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_storefront_content");

    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return DEFAULT_CONTENT;
    }

    const record = data as Record<string, unknown>;

    return {
      welcomeMessage:
        readText(record.welcomeMessage) ??
        readText(record.welcome_message) ??
        DEFAULT_WELCOME_MESSAGE,
      welcomeParagraph:
        readText(record.welcomeParagraph) ??
        readText(record.welcome_paragraph) ??
        DEFAULT_WELCOME_PARAGRAPH,
    };
  } catch {
    return DEFAULT_CONTENT;
  }
}
