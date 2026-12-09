/**
 * `POST /api/assistant` (9 Dec 2026): the help assistant's answer to one question. Public, rate-limited per visitor,
 * nothing stored, the question never logged. Danger gets the written answer before any model call; see
 * core/assistant/service.ts for the order of the checks.
 */
import { AssistantQuestion } from "@/contracts/assistant";
import { answerQuestion } from "@/core/assistant/service";
import { personLimit } from "@/core/person/http";
import { portalEnabled } from "@/core/portal/client";
import { helpAssistantData } from "@/components/public/help-topics";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: AssistantQuestion, rateLimit: personLimit("assistant") }, async ({ body }) => {
  const { topics, dangerWords } = await helpAssistantData(portalEnabled(), body.language);
  return answerQuestion({ question: body.question, language: body.language }, { topics, dangerWords });
});
