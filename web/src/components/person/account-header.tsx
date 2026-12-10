"use client";

/**
 * The signed-in complainant's own header (9 Dec 2026, layout B): one compact bar that is clearly not the home
 * page — Nivara, the person's initials (a small menu with Profile and Sign out) and, since 10 Dec 2026, a Sign out
 * button in plain sight — with the account's tabs under it: My cases, Profile, New complaint.
 * Polished 9 Dec 2026: the menu button shows the person's first name beside their initials ("Account menu" follows it
 * for screen readers), so the bar reads as theirs.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, FilePlus2, FolderOpen, LogOut, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/public/wordmark";
import { initialsOf } from "@/lib/initials";
import { personSignOut } from "./session-guard";

function AccountMenu({ name }: { name: string }) {
  const t = useTranslations("person.shell");
  const [open, setOpen] = useState(false);
  const first = name.trim().split(" ")[0] || name;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex min-h-11 max-w-[14rem] items-center gap-2 rounded-full border border-line p-1 pr-3 hover:bg-surface-2" data-testid="account-menu">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-deep">{initialsOf(name)}</span>
        <span className="truncate text-body-sm font-medium text-ink">{first}</span>
        <span className="sr-only">{t("menu")}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-2" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-line bg-surface p-1.5 shadow-raise">
          <p className="truncate border-b border-line px-3 pb-2 pt-1.5 font-semibold text-ink">{name}</p>
          <Link role="menuitem" href="/account/profile" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-body-sm text-ink no-underline hover:bg-surface-2">
            <UserRound className="size-4" aria-hidden /> {t("profile")}
          </Link>
          <button role="menuitem" type="button" onClick={() => void personSignOut()} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-body-sm text-ink hover:bg-surface-2" data-testid="person-sign-out">
            <LogOut className="size-4" aria-hidden /> {t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Sign out in plain sight (10 Dec 2026, Anushka): not only inside the account menu. Icon only on phones. */
function SignOutButton() {
  const t = useTranslations("person.shell");
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setBusy(true);
        void personSignOut();
      }}
      disabled={busy}
      aria-label={t("signOut")}
      title={t("signOut")}
      className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line px-3 text-body-sm font-medium text-ink hover:bg-surface-2 disabled:opacity-60"
      data-testid="person-sign-out-button"
    >
      <LogOut className="size-4 shrink-0" aria-hidden />
      <span className="hidden sm:inline">{t("signOut")}</span>
    </button>
  );
}

export function AccountHeader({ name, portalOn }: { name: string; portalOn: boolean }) {
  const t = useTranslations("person.shell");
  const path = usePathname();
  const tabs = [
    { href: "/account", label: t("myCases"), icon: FolderOpen, active: path === "/account" || path.startsWith("/account/cases") },
    { href: "/account/profile", label: t("profile"), icon: UserRound, active: path.startsWith("/account/profile") },
    ...(portalOn ? [{ href: "/start", label: t("newComplaint"), icon: FilePlus2, active: false }] : []),
  ];
  return (
    <header className="border-b border-line bg-surface" data-testid="account-header">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 md:flex-nowrap md:px-8">
        <Link href="/account" className="flex h-16 items-center no-underline">
          <Wordmark size="md" />
        </Link>
        <div className="order-last -mx-4 w-[calc(100%+2rem)] border-t border-line md:order-none md:mx-0 md:w-auto md:flex-1 md:border-t-0">
          <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto overflow-y-hidden px-2 [scrollbar-width:none] md:px-0 [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={`-mb-px flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-body-sm font-medium no-underline transition-colors md:min-h-16 ${tab.active ? "border-brand text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
                data-testid={`tab-${tab.href.replace(/\//g, "-").replace(/^-/, "")}`}
              >
                <tab.icon className="size-4" aria-hidden /> {tab.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <AccountMenu name={name} />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
