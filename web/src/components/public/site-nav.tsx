"use client";

/**
 * Public navbar (plan §6.1). Since 9 Dec 2026 it follows the D1 mockup the team chose: under the help bar (14566,
 * 112, language, Quick exit; components/theme/help-strip) a plain white row with a thin rule: the Nivara wordmark
 * (Home), then My cases, How it works, Privacy and Questions (home-page sections for now; the current page is
 * underlined), and on the right Staff login as a quiet link, Sign in (My account when signed in) and Register a
 * complaint as the one filled button. On small screens the links and buttons fold into the Menu.
 * With the portal off, Sign in and Register are hidden and Staff login stands alone.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, CircleUserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { MobileMenu } from "./mobile-menu";
import { Wordmark } from "./wordmark";

/** `portalHref` (role addresses): the signed-in staff member's own home; /staff forwards there when not given. */
export function SiteNav({ signedIn, personSignedIn = false, portalOn, portalHref = "/staff" }: { signedIn: boolean; personSignedIn?: boolean; portalOn: boolean; portalHref?: string }) {
  const path = usePathname();
  const t = useTranslations("public.nav");
  const links = [
    { href: "/account", label: t("myCases"), active: path === "/account" },
    { href: "/#how-it-works", label: t("howItWorks"), active: false },
    { href: "/#privacy", label: t("privacy"), active: false },
    { href: "/#questions", label: t("questions"), active: false },
  ];
  const person = personSignedIn ? { href: "/account", label: t("myAccount"), testId: "nav-my-account" } : { href: "/account/sign-in", label: t("signIn"), testId: "nav-sign-in" };
  const staff = signedIn ? { href: portalHref, label: t("openPortal"), testId: "nav-portal" } : { href: "/login", label: t("staffLogin"), testId: "nav-staff-login" };
  return (
    <header className="relative z-40 border-b border-line bg-surface lg:sticky lg:top-11" data-testid="site-header">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-5 md:px-8">
        <Link href="/" className="shrink-0 no-underline" aria-label={t("home")}>
          <Wordmark />
        </Link>
        <nav aria-label={t("site")} className="ml-4 hidden h-full items-stretch xl:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.active ? "page" : undefined}
              className={`-mb-px flex items-center whitespace-nowrap border-b-2 px-3 text-body-sm font-medium no-underline transition-colors ${l.active ? "border-brand text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <Link href={staff.href} className={`btn hidden whitespace-nowrap lg:inline-flex ${portalOn ? "btn-quiet px-3 font-medium text-ink-2 hover:text-ink" : "btn-secondary"}`} data-testid={staff.testId}>
            {staff.label}
            {signedIn && <ArrowRight className="size-4" aria-hidden />}
          </Link>
          {portalOn && (
            <Link href={person.href} className="btn btn-secondary hidden whitespace-nowrap lg:inline-flex" data-testid={person.testId}>
              <CircleUserRound className="size-4" aria-hidden /> {person.label}
            </Link>
          )}
          {portalOn && (
            <Link href="/start" className="btn btn-primary hidden whitespace-nowrap px-5 lg:inline-flex" data-testid="nav-register">
              {t("register")} <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
          <MobileMenu links={links} staff={staff} person={portalOn ? person : undefined} register={portalOn ? t("register") : undefined} />
        </div>
      </div>
    </header>
  );
}
