/**
 * Puts the help assistant on a complainant layout (9 Dec 2026): the public pages, the account and the complaint
 * journey. Server component: the written topics are built here in the site language and passed down.
 */
import { portalEnabled } from "@/core/portal/client";
import { HelpAssistant } from "./help-assistant";
import { helpAssistantData } from "./help-topics";

export async function HelpAssistantMount({ offset = "page" }: { offset?: "page" | "journey" }) {
  const { text, topics, dangerWords } = await helpAssistantData(portalEnabled());
  return <HelpAssistant text={text} topics={topics} dangerWords={dangerWords} offset={offset} />;
}
