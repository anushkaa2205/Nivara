"use client";

/**
 * Quick exit (Phase P, P-D6, FR-PORTAL-06; plan §6.1). Always visible. Replaces this page with a neutral
 * public site through `location.replace`, so Back does not return to Nivara, and drops anything this
 * tab kept (the conversation lives in memory and goes with the page). Since 9 Dec 2026 it also signs the
 * complainant out (a beacon, so leaving is never delayed).
 */
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

/** Where Quick exit goes (plan §14: a neutral public site). */
export const QUICK_EXIT_URL = "https://www.google.com";

export function quickExit(target = QUICK_EXIT_URL): void {
  try {
    navigator.sendBeacon?.("/api/person/sign-out");
  } catch {
    /* leaving is what matters */
  }
  try {
    sessionStorage.clear();
  } catch {
    /* storage may be blocked; leaving is what matters */
  }
  window.location.replace(target);
}

export function QuickExit({ tone = "dark", compact = false }: { tone?: "dark" | "light"; compact?: boolean }) {
  const t = useTranslations("public.header");
  return (
    <button
      type="button"
      onClick={() => quickExit()}
      title={t("quickExitHint")}
      className={`btn btn-sm gap-1.5 whitespace-nowrap ${compact ? "px-2 text-[0.875rem] sm:px-3 sm:text-body-sm" : ""} ${tone === "light" ? "border-white bg-white text-night hover:bg-white/90" : "bg-ink text-white hover:bg-ink/90"}`}
      data-testid="quick-exit"
    >
      <LogOut className={`size-4 ${compact ? "hidden sm:block" : ""}`} aria-hidden /> {t("quickExit")}
    </button>
  );
}
