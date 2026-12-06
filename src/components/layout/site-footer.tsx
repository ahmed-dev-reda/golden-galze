import Link from "next/link";
import { connection } from "next/server";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { parseStorefrontSettings } from "@/lib/settings/storefront-settings";
import { createClient } from "@/utils/supabase/server";
import {
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaYoutube,
} from "react-icons/fa";
import { FaTiktok } from "react-icons/fa6";

async function getStorefront() {
  try {
    await connection();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_storefront_settings");
    console.log("Storefront settings data:", data);
    if (error) return null;
    return parseStorefrontSettings(data);
  } catch {
    return null;
  }
}

export async function SiteFooter() {
  const settings = await getStorefront();
  const whatsappUrl = settings ? buildWhatsAppUrl(settings.whatsapp) : null;
  const socialLinks = settings
    ? [
        { label: "فيسبوك", href: settings.facebookUrl, Icon: FaFacebookF },
        { label: "إنستغرام", href: settings.instagramUrl, Icon: FaInstagram },
        { label: "تيك توك", href: settings.tiktokUrl, Icon: FaTiktok },
        { label: "يوتيوب", href: settings.youtubeUrl, Icon: FaYoutube },
      ]
    : [];

  return (
    <footer className="border-t border-white/10 bg-brand">
      <div className="mx-auto grid w-[calc(100%-2rem)] max-w-6xl grid-cols-2 gap-x-4 gap-y-6 py-7 sm:grid-cols-[2fr_1fr_1fr] sm:gap-9">
        <div className="flex flex-col items-start gap-2 text-[13px] text-white/75">
          <h2 className="mb-1 mt-0 text-sm font-semibold text-white">
            روابط سريعة
          </h2>
          <Link className="font-semibold hover:text-brand-accent" href="/">
            الرئيسية
          </Link>
          <Link
            className="font-semibold hover:text-brand-accent"
            href="/filled-donuts"
          >
            الدونات المحشية
          </Link>
          <Link className="font-semibold hover:text-brand-accent" href="/mini-donuts">
            الميني دونات
          </Link>
        </div>

        <div className="flex flex-col items-start gap-2 text-[13px] text-white/75">
          <h2 className="mb-1 mt-0 text-sm font-semibold text-white">
            تواصل معانا
          </h2>

          {whatsappUrl ? (
            <a
              className="inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-brand-accent"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="تواصل معنا عبر واتساب"
            >
              <FaWhatsapp className="size-4" aria-hidden="true" />
              واتساب
            </a>
          ) : null}

          {socialLinks.map(({ label, href, Icon }) => (
            <a
              key={label}
              href={href ?? ""}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-brand-accent"
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </a>
          ))}

          {!whatsappUrl && socialLinks.length === 0 && (
            <span>بيانات التواصل هتتوفر قريب.</span>
          )}
        </div>
      </div>
    </footer>
  );
}
