/**
 * Public shell (NIVARA_FLOW_AND_UI_PLAN.md §6.1): navbar and page. The footer is on the home page only (2 Dec 2026).
 * Since 9 Dec 2026 the navbar knows whether a complainant is signed in (My account / Sign in), and a signed-in
 * complainant's session is watched for inactivity on every public page.
 * Since 9 Dec 2026 the pages sit under the help bar (14566, 112, language, Quick exit), which stays on screen on
 * every page, and the D1 navbar (a plain white row).
 * Since 9 Dec 2026 the help assistant's round launcher floats over every public page.
 */
import { SessionGuard } from "@/components/person/session-guard";
import { HelpAssistantMount } from "@/components/public/help-assistant-mount";
import { SiteNav } from "@/components/public/site-nav";
import { HelpStrip } from "@/components/theme/help-strip";
import { SiteTheme } from "@/components/theme/world";
import { portalEnabled } from "@/core/portal/client";
import { currentPerson } from "@/core/person/session";
import { currentStaff } from "@/lib/staff-session";
import { homeFor } from "@/lib/staff-nav";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [user, person] = await Promise.all([currentStaff(), currentPerson()]);
  return (
    <SiteTheme>
      <HelpStrip width="max-w-7xl" />
      <SiteNav signedIn={!!user} personSignedIn={!!person} portalOn={portalEnabled()} portalHref={user ? homeFor(user.role) : undefined} />
      {person && <SessionGuard />}
      <div className="flex flex-1 flex-col">{children}</div>
      <HelpAssistantMount />
    </SiteTheme>
  );
}
