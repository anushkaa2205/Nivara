/** Shown at once below the navbar while a public page loads (speed fix, 4 Dec 2026). */
import { getTranslations } from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("public");
  return (
    <div role="status" aria-live="polite" className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-12 md:px-8 md:py-20">
      <span className="sr-only">{t("loading")}</span>
      <div className="skeleton h-12 w-2/3 max-w-xl" />
      <div className="skeleton h-5 w-1/2 max-w-md" />
    </div>
  );
}
