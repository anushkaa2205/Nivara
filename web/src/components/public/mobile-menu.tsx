"use client";

/**
 * Small-screen menu for the public navbar (plan §6.1; D1 look, 9 Dec 2026): a "Menu" button that opens a panel
 * under the navbar with the links, Sign in / My account, Staff login and Register a complaint. The language
 * switcher, Quick exit, 112 and 14566 stay in the help bar above, always on screen.
 */
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function MobileMenu({
  links,
  staff,
  person,
  register,
}: {
  links: { href: string; label: string; active?: boolean }[];
  staff: { href: string; label: string; testId: string };
  /** Complainant Sign in / My account (9 Dec 2026); absent while the portal is off. */
  person?: { href: string; label: string; testId: string };
  /** Label of Register a complaint; absent while the portal is off. */
  register?: string;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("public.nav");
  const item = "flex min-h-12 items-center border-b border-line px-1 text-lead font-medium text-ink no-underline hover:text-brand";
  return (
    <div className="xl:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? t("menuClose") : t("menuOpen")}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-sm btn-secondary gap-1.5 px-3"
        data-testid="menu-toggle"
      >
        {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
        <span aria-hidden>{t("menu")}</span>
      </button>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-full z-40 border-b border-line bg-surface px-5 pb-5 pt-1 shadow-raise md:px-8">
          <nav aria-label={t("site")} className="mx-auto flex max-w-7xl flex-col">
            <Link href="/" onClick={() => setOpen(false)} className={item}>
              {t("homeLink")}
            </Link>
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={l.active ? "page" : undefined} className={`${item} ${l.active ? "text-brand underline decoration-2 underline-offset-[6px]" : ""}`}>
                {l.label}
              </Link>
            ))}
            {person && (
              <Link href={person.href} onClick={() => setOpen(false)} className={item} data-testid={`${person.testId}-menu`}>
                {person.label}
              </Link>
            )}
            <Link href={staff.href} onClick={() => setOpen(false)} className={`${item} text-ink-2`} data-testid={`${staff.testId}-menu`}>
              {staff.label}
            </Link>
            {register && (
              <Link href="/start" onClick={() => setOpen(false)} className="btn btn-primary btn-lg mt-4 justify-between" data-testid="nav-register-menu">
                {register} <ArrowRight className="size-5" aria-hidden />
              </Link>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
