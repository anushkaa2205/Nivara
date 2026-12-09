/**
 * The portal journey (plan §6.3). Public; off (404) unless PORTAL_ENABLED. Since 2 Dec 2026 it lives in
 * its own route group, `(assessment)`, so the public navbar and footer do not appear: one compact
 * AssessmentHeader (Nivara, language, Privacy, Exit) instead. The layout holds the conversation in
 * memory for the four steps on `/start`. Part of the Nivara portal, not of the module.
 * Since 9 Dec 2026 filing needs an account: a signed-out visitor is sent to sign in first, and the journey starts
 * from the person's profile (contact details, district).
 * Since 9 Dec 2026 the journey sits in the quiet site look (components/theme), under the help bar, with the help
 * assistant's launcher lifted above the phone's Back / Continue bar.
 */
import { notFound, redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { PORTAL_CLIENT_MESSAGES, pickMessages } from "@/i18n/client-messages";
import { AssessmentHeader } from "@/components/portal/assessment-header";
import { PortalProvider } from "@/components/portal/portal-provider";
import { SessionGuard } from "@/components/person/session-guard";
import { HelpAssistantMount } from "@/components/public/help-assistant-mount";
import { HelpStrip } from "@/components/theme/help-strip";
import { SiteTheme } from "@/components/theme/world";
import { portalEnabled } from "@/core/portal/client";
import { getProfile } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";

export const dynamic = "force-dynamic";

export default async function StartLayout({ children }: { children: React.ReactNode }) {
  if (!portalEnabled()) notFound();
  const person = await currentPerson();
  if (!person) redirect("/account/sign-in?next=/start");
  const [messages, profile] = await Promise.all([getMessages(), getProfile(person.accountId)]);
  return (
    <NextIntlClientProvider messages={pickMessages(messages, PORTAL_CLIENT_MESSAGES)}>
      <PortalProvider profile={{ fullName: profile.fullName, phone: profile.phone, email: profile.email, districtCode: profile.districtCode, consentDefaults: profile.consentDefaults }}>
        <SessionGuard />
        <SiteTheme>
          <HelpStrip width="max-w-6xl" />
          <AssessmentHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <HelpAssistantMount offset="journey" />
        </SiteTheme>
      </PortalProvider>
    </NextIntlClientProvider>
  );
}
