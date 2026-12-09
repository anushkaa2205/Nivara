"use client";

/**
 * Keeps a complainant's session honest on a shared phone (9 Dec 2026). Typing, speaking, scrolling and tapping
 * count as activity and are reported to the server at most once a minute. After 14 minutes without activity a
 * warning offers "Stay signed in"; at 15 minutes the person is signed out and sent to the sign-in page. Nothing is
 * kept on the device: an unfinished complaint in memory goes with the page.
 */
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { ACTIVITY_EVENT, IDLE_MS, PING_EVERY_MS, WARN_BEFORE_MS } from "@/core/person/timing";

const EVENTS = ["keydown", "input", "pointerdown", "wheel", "touchstart", "scroll"] as const;

/** Signs out on the server and leaves for the sign-in page (used by the idle timer and by "Sign out"). */
export async function personSignOut(target = "/account/sign-in?ended=1"): Promise<void> {
  await fetch("/api/person/sign-out", { method: "POST", keepalive: true }).catch(() => null);
  window.location.replace(target);
}

export function SessionGuard() {
  const t = useTranslations("person.session");
  // Set when the page mounts (the server already counted this page load as activity).
  const last = useRef(0);
  const lastPing = useRef(0);
  const leaving = useRef(false);
  const [left, setLeft] = useState<number | null>(null);

  const expire = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    void personSignOut("/account/sign-in?expired=1");
  }, []);

  const ping = useCallback(async () => {
    lastPing.current = Date.now();
    const r = await fetch("/api/person/session", { method: "POST" }).catch(() => null);
    if (!r) return; // offline: the server limit still applies
    const data = (await r.json().catch(() => null)) as { signedIn?: boolean } | null;
    if (r.ok && data && data.signedIn === false) expire();
  }, [expire]);

  const activity = useCallback(() => {
    last.current = Date.now();
    setLeft(null);
    if (Date.now() - lastPing.current > PING_EVERY_MS) void ping();
  }, [ping]);

  useEffect(() => {
    last.current = Date.now();
    lastPing.current = Date.now();
  }, []);

  useEffect(() => {
    const check = () => {
      const idle = Date.now() - last.current;
      if (idle >= IDLE_MS) return expire();
      setLeft(idle >= IDLE_MS - WARN_BEFORE_MS ? Math.ceil((IDLE_MS - idle) / 1000) : null);
    };
    for (const e of EVENTS) window.addEventListener(e, activity, { passive: true, capture: true });
    window.addEventListener(ACTIVITY_EVENT, activity);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(check, 1000);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, activity, { capture: true });
      window.removeEventListener(ACTIVITY_EVENT, activity);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [activity, expire]);

  if (left === null) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/40 p-4" data-testid="session-warning">
      <div role="alertdialog" aria-modal="true" aria-labelledby="session-warning-title" className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-raise">
        <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand" aria-hidden>
          <Clock className="size-5" />
        </span>
        <h2 id="session-warning-title" className="mt-3 text-lg font-semibold text-ink">
          {t("title")}
        </h2>
        <p className="mt-1 text-body-sm leading-relaxed text-ink-2" aria-live="polite">
          {t("body", { seconds: left })}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={() => void personSignOut()} data-testid="session-sign-out">
            {t("signOut")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            autoFocus
            onClick={() => {
              activity();
              void ping();
            }}
            data-testid="session-stay"
          >
            {t("stay")}
          </button>
        </div>
      </div>
    </div>
  );
}
