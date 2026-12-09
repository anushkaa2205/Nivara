/** The site's 404 page (9 Dec 2026), in the site language, for any address that does not exist. */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StatusPage } from "@/components/public/status-page";

export async function generateMetadata() {
  return { title: (await getTranslations("public.notFound"))("eyebrow") };
}

export default async function NotFound() {
  const t = await getTranslations("public.notFound");
  const e = await getTranslations("public.errorPage");
  return (
    <StatusPage
      testId="not-found"
      eyebrow={t("eyebrow")}
      title={t("title")}
      body={t("body")}
      help={e("help")}
      actions={
        <Link href="/" className="btn btn-primary">
          {t("home")}
        </Link>
      }
    />
  );
}
