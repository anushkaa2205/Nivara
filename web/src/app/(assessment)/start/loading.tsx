/** Shown at once below the portal header while the journey loads (speed fix, 4 Dec 2026). */
import { getTranslations } from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("public");
  return (
    <div role="status" aria-live="polite" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8 md:px-8">
      <span className="sr-only">{t("loading")}</span>
      <div className="skeleton h-1.5 w-full" />
      <div className="skeleton mt-4 h-12 w-2/3" />
      <div className="skeleton h-5 w-3/4" />
      <div className="skeleton mt-4 h-64 w-full" />
    </div>
  );
}
