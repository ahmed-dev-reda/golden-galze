import { getStorefrontNote } from "@/lib/settings/storefront-note";

/** Announcement bar rendered under the header when the admin saved a note. */
export async function StoreNote() {
  const note = await getStorefrontNote();
  if (!note) return null;

  return (
    <div className="border-b border-brand-accent/40 bg-brand-light">
      <p
        className="mx-auto w-[calc(100%-2rem)] max-w-6xl py-2 text-center text-[13px] font-semibold text-brand sm:text-sm"
        role="status"
      >
        {note}
      </p>
    </div>
  );
}
