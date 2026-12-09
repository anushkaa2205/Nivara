/**
 * Builds the help assistant's topics on the server (9 Dec 2026), in the site language, so the browser receives only
 * this short list and not a messages namespace. Six topics reuse the home page's questions (faq1, 2, 3, 5, 6) and the
 * nav's button labels, so the wording stays the same everywhere. Keywords are the site language's plus English, so
 * "complaint" or "track" typed on a Hindi page still finds the answer. With the portal off, the topics about
 * registering, accounts and My cases are left out (their pages are off too).
 */
import { getTranslations } from "next-intl/server";
import { DANGER_TOPIC, splitWords, type HelpAction, type HelpTopic } from "@/lib/help-assistant";

export interface HelpAssistantText {
  open: string;
  title: string;
  subtitle: string;
  close: string;
  greeting: string;
  note: string;
  placeholder: string;
  send: string;
  fallback: string;
  more: string;
  you: string;
  bot: string;
  aiLabel: string;
  thinking: string;
  expand: string;
  collapse: string;
}

/** `locale`: the language to build in (the API route passes the one the panel asked in); default the site language. */
export async function helpAssistantData(portalOn: boolean, locale?: string): Promise<{ text: HelpAssistantText; topics: HelpTopic[]; dangerWords: string[] }> {
  const ns = (namespace: string) => (locale ? getTranslations({ locale, namespace }) : getTranslations(namespace));
  const [a, en, home, nav] = await Promise.all([ns("public.assistant"), getTranslations({ locale: "en", namespace: "public.assistant" }), ns("public.home"), ns("public.nav")]);
  const words = (key: string) => [...new Set([...splitWords(a(key)), ...splitWords(en(key))])];

  const call14566: HelpAction = { label: a("actions.call14566"), href: "tel:14566", tone: "secondary" };
  const call112: HelpAction = { label: a("actions.call112"), href: "tel:112", tone: "danger" };
  const register: HelpAction = { label: nav("register"), href: "/start", tone: "primary" };
  const myCases: HelpAction = { label: nav("myCases"), href: "/account", tone: "primary" };

  const own = (id: string, actions: HelpAction[], values?: Record<string, string>): HelpTopic => ({
    id,
    question: a(`topics.${id}.q`),
    answer: a(`topics.${id}.a`, values),
    keywords: words(`topics.${id}.keywords`),
    actions,
  });
  const faq = (id: string, n: number, actions: HelpAction[]): HelpTopic => ({
    id,
    question: home(`faq${n}Q`),
    answer: home(`faq${n}A`),
    keywords: words(`topics.${id}.keywords`),
    actions,
  });

  const all: (HelpTopic | false)[] = [
    portalOn && own("register", [register]),
    portalOn && faq("track", 5, [myCases]),
    portalOn && own("after", [myCases]),
    portalOn &&
      own("account", [
        { label: a("actions.signUp"), href: "/account/sign-up", tone: "primary" },
        { label: nav("signIn"), href: "/account/sign-in", tone: "secondary" },
      ]),
    own("privacy", []),
    faq("free", 1, []),
    faq("languages", 3, []),
    faq("write", 2, portalOn ? [register] : []),
    own("person", [call14566]),
    own("laws", [], { law1: home("law1Name"), law2: home("law2Name") }),
    // Reached by its chip or by any of `dangerWords`, which are checked before every other topic.
    { id: DANGER_TOPIC, question: home("faq6Q"), answer: home("faq6A"), keywords: [], actions: [call112, call14566], urgent: true },
  ];

  return {
    text: {
      open: a("open"),
      title: a("title"),
      subtitle: a("subtitle"),
      close: a("close"),
      greeting: a("greeting"),
      note: a("note"),
      placeholder: a("placeholder"),
      send: a("send"),
      fallback: a("fallback"),
      more: a("more"),
      you: a("you"),
      bot: a("bot"),
      aiLabel: a("aiLabel"),
      thinking: a("thinking"),
      expand: a("expand"),
      collapse: a("collapse"),
    },
    topics: all.filter((t): t is HelpTopic => t !== false),
    dangerWords: words("dangerWords"),
  };
}
