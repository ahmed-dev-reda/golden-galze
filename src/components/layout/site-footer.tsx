import Link from "next/link";
import { connection } from "next/server";
import { buildWhatsAppUrl } from "@/lib/utils";
import { parseStorefrontSettings } from "@/lib/settings/storefront-settings";
import { createClient } from "@/utils/supabase/server";
import { Reveal } from "@/components/motion/reveal";
import type { CSSProperties } from "react";
import type { IconType } from "react-icons";
import {
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaYoutube,
} from "react-icons/fa";
import { FaTiktok } from "react-icons/fa6";

const SOCIAL_STYLES = {
  whatsapp: { accent: "#25D366", background: "#25D366" },
  facebook: { accent: "#1877F2", background: "#1877F2" },
  instagram: {
    accent: "#E1306C",
    background: "linear-gradient(45deg, #FCAF45 0%, #E1306C 50%, #833AB4 100%)",
  },
  tiktok: { accent: "#FE2C55", background: "#FE2C55" },
  youtube: { accent: "#FF0033", background: "#FF0033" },
} as const;

type SocialPlatform = keyof typeof SOCIAL_STYLES;

type SocialButtonProps = {
  platform: SocialPlatform;
  label: string;
  href: string;
  Icon: IconType;
};

/** Circular social link that switches to the platform colors on hover. */
function SocialButton({ platform, label, href, Icon }: SocialButtonProps) {
  const { accent, background } = SOCIAL_STYLES[platform];

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={`تواصل معنا عبر ${label}`}
      style={
        {
          "--social-color": accent,
          "--social-hover-bg": background,
        } as CSSProperties
      }
      className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white/5 text-white/75 transition-all duration-300 ease-out before:absolute before:inset-0 before:rounded-full before:[background:var(--social-hover-bg)] before:opacity-0 before:transition-opacity before:duration-300 before:ease-out hover:-translate-y-[3px] hover:border-(--social-color) hover:text-white hover:shadow-[0_10px_24px_-10px_var(--social-color)] hover:before:opacity-100 focus-visible:-translate-y-[3px] focus-visible:border-(--social-color) focus-visible:text-white focus-visible:shadow-[0_10px_24px_-10px_var(--social-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-brand focus-visible:before:opacity-100"
    >
      <Icon className="relative z-10 size-[18px]" aria-hidden="true" />
    </a>
  );
}

function isSafeHttpUrl(value: string): boolean {
  if (!value.trim()) return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

async function getStorefront() {
  try {
    await connection();
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_storefront_settings");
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
        {
          platform: "facebook" as const,
          label: "فيسبوك",
          href: settings.facebookUrl,
          Icon: FaFacebookF,
        },
        {
          platform: "instagram" as const,
          label: "إنستغرام",
          href: settings.instagramUrl,
          Icon: FaInstagram,
        },
        {
          platform: "tiktok" as const,
          label: "تيك توك",
          href: settings.tiktokUrl,
          Icon: FaTiktok,
        },
        {
          platform: "youtube" as const,
          label: "يوتيوب",
          href: settings.youtubeUrl,
          Icon: FaYoutube,
        },
      ].filter((link) => isSafeHttpUrl(link.href))
    : [];

  return (
    <footer className="border-t border-white/10 bg-brand">
      <div className="mx-auto grid w-[calc(100%-2rem)] max-w-6xl grid-cols-2 gap-x-4 gap-y-6 py-7 sm:grid-cols-[2fr_1fr_1fr] sm:gap-9">
        <Reveal className="flex flex-col items-start gap-2 text-[13px] text-white/75">
          <h2 className="mb-1 mt-0 text-xl font-semibold text-white">
            روابط سريعة
          </h2>

          <Link
            className="font-semibold hover:text-brand-accent"
            href="/filled-donuts"
          >
            الدونات المحشية
          </Link>
          <Link
            className="font-semibold hover:text-brand-accent"
            href="/mini-donuts"
          >
            الميني دونات
          </Link>
        </Reveal>

        <Reveal
          delay={0.08}
          className="flex flex-wrap items-center gap-2.5"
        >
          {whatsappUrl && (
            <SocialButton
              platform="whatsapp"
              label="واتساب"
              href={whatsappUrl}
              Icon={FaWhatsapp}
            />
          )}

          {socialLinks.map(({ platform, label, href, Icon }) => (
            <SocialButton
              key={platform}
              platform={platform}
              label={label}
              href={href}
              Icon={Icon}
            />
          ))}

          {!whatsappUrl && socialLinks.length === 0 && (
            <span>بيانات التواصل هتتوفر قريب.</span>
          )}
        </Reveal>
      </div>
    </footer>
  );
}
