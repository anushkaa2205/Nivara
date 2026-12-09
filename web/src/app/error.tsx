"use client";

/**
 * The site's error page (9 Dec 2026): shown when a page fails to load (for example, the database cannot be reached).
 * A calm message in the site language, 14566 and 112 on screen, Try again and the home page. Never the error text
 * itself: it may name internals, and the person only needs to know it is not their fault.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { StatusPage } from "@/components/public/status-page";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("public.errorPage");
  useEffect(() => {
    // The browser console only: the name and the server's digest, which matches the server log line.
    console.error(error.name, error.digest ?? "");
  }, [error]);
  return (
    <StatusPage
      testId="error-page"
      eyebrow={t("eyebrow")}
      title={t("title")}
      body={t("body")}
      help={t("help")}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            {t("retry")}
          </button>
          <Link href="/" className="btn btn-secondary">
            {t("home")}
          </Link>
        </>
      }
    />
  );
}
