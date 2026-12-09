"use client";

/**
 * The help bar (9 Dec 2026): a slim bar at the very top of every public, journey and account page that always stays
 * on screen. The NHAA helpline 14566, Emergency 112 (the only red on the site), the language switcher and Quick exit
 * (PRODUCT.md: always visible). One of each per page, so the test ids stay unique: the public pages keep the
 * language switcher in their floating navbar, so there the bar leaves it out.
 */
import { Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { QuickExit } from "@/components/public/quick-exit";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

/** `width`: the max width of the layout below, so the bar lines up with its header. `language`: false where the page has its own switcher. */
export function HelpStrip({ width = "max-w-6xl", language = true }: { width?: "max-w-7xl" | "max-w-6xl" | "max-w-5xl"; language?: boolean }) {
  const h = useTranslations("public.header");
  return (
    <div className="sticky top-0 z-50 border-b border-line bg-surface-2" data-testid="help-strip">
      <div className={`mx-auto flex h-11 w-full ${width} items-center justify-between gap-2 px-3 sm:px-4 md:px-8`}>
        <div className="flex shrink-0 items-center gap-3 text-sm sm:gap-5">
          <a href="tel:14566" className="inline-flex items-center gap-1.5 font-medium text-ink no-underline hover:text-brand">
            <Phone className="size-3.5" aria-hidden />
            <span className="sr-only sm:not-sr-only">{h("helpline").replace(/\s*14566\s*/, "")} </span>
            14566
          </a>
          <a href="tel:112" className="inline-flex items-center gap-1.5 font-medium text-danger no-underline hover:underline">
            <span className="sr-only sm:not-sr-only">{h("emergency").replace(/\s*112\s*/, "")} </span>
            112
          </a>
        </div>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {language && <LanguageSwitcher compact />}
          <QuickExit compact />
        </div>
      </div>
    </div>
  );
}
