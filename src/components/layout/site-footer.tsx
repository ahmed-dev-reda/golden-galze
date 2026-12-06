import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import logo from "@/app/logo.png";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { parseStorefrontSettings } from "@/lib/storefront-settings";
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
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid w-[calc(100%-2rem)] max-w-6xl grid-cols-2 gap-x-4 gap-y-6 py-7 sm:grid-cols-[2fr_1fr_1fr] sm:gap-9">
        <div className="col-span-2 sm:col-span-1">
          <Link
            className="inline-flex items-center gap-2.5 whitespace-nowrap text-[15px] font-bold sm:text-[17px]"
            href="/"
          >
            <Image
              src={logo}
              alt="شعار جولدن جليز دونات"
              width={40}
              height={40}
              loading="eager"
            />
            <span>
              جولدن جليز <b className="text-brand">دونات</b>
            </span>
          </Link>
          <p className="mb-0 mt-3 max-w-sm text-[13px] leading-7 text-muted">
            أهلاً بيك في عالم الدونات! اختار الدونات المفضلة عندك واستمتع بأحلى
            طعم.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 text-[13px] text-muted">
          <h2 className="mb-1 mt-0 text-sm font-semibold text-ink">
            روابط سريعة
          </h2>
          <Link className="hover:text-brand" href="/">
            الرئيسية
          </Link>
          <Link className="hover:text-brand" href="/filled-donuts">
            الدونات المحشية
          </Link>
          <Link className="hover:text-brand" href="/mini-donuts">
            الميني دونات
          </Link>
        </div>

        <div className="flex flex-col items-start gap-2 text-[13px] text-muted">
          <h2 className="mb-1 mt-0 text-sm font-semibold text-ink">
            تواصل معانا
          </h2>

          {whatsappUrl ? (
            <a
              className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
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
              className="inline-flex items-center gap-1.5 font-semibold text-brand transition-colors hover:underline"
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
      <div className="flex min-h-12 flex-col justify-center gap-2 border-t border-line px-4 py-3 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-[max(1rem,calc((100%-72rem)/2))]">
        <span>© جولدن جليز دونات. جميع الحقوق محفوظة.</span>
        <span>معمول بحب، مخصوص ليك.</span>
      </div>
    </footer>
  );
}
