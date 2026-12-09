/**
 * The signed-in complainant's area (9 Dec 2026, layout B): its own compact header and tabs, not the home page's
 * navbar, so My cases and Profile read as the person's account. Signed in only; the idle sign-out runs on every
 * page here. The helpline numbers stay at the foot of every page.
 * Since 9 Dec 2026 the account sits in the quiet site look (components/theme), under the help bar (14566, 112,
 * language), and the foot of every page carries the two numbers. The help assistant floats over every page.
 */
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AccountHeader } from "@/components/person/account-header";
import { SessionGuard } from "@/components/person/session-guard";
import { HelpAssistantMount } from "@/components/public/help-assistant-mount";
import { HelpStrip } from "@/components/theme/help-strip";
import { SiteTheme } from "@/components/theme/world";
import { portalEnabled } from "@/core/portal/client";
import { getProfile } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const person = await currentPerson();
  if (!person) redirect("/account/sign-in?next=/account");
  const [profile, t, h] = await Promise.all([getProfile(person.accountId), getTranslations("person.shell"), getTranslations("public.header")]);
  return (
    <SiteTheme>
      <HelpStrip width="max-w-5xl" />
      <AccountHeader name={profile.fullName} portalOn={portalEnabled()} />
      <SessionGuard />
      <div className="flex flex-1 flex-col">{children}</div>
      <HelpAssistantMount />
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-5 text-body-sm text-ink-2 md:px-8">
          <span>{t("help")}</span>
          <a href="tel:14566" className="link font-medium">
            {h("helpline")}
          </a>
          <a href="tel:112" className="font-medium text-danger underline underline-offset-4">
            {h("emergency")}
          </a>
        </div>
      </footer>
    </SiteTheme>
  );
}
