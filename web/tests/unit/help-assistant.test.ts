/**
 * The home page help assistant's matching (9 Dec 2026): written answers only (rule 2), picked from what is typed;
 * danger words always lead to the 112 / 14566 answer.
 */
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import bn from "../../messages/bn.json";
import mr from "../../messages/mr.json";
import ta from "../../messages/ta.json";
import { DANGER_TOPIC, matchTopic, normalise, splitWords, type HelpTopic } from "@/lib/help-assistant";

type Messages = typeof en;

/** The same topics the server builds, keywords from one language plus English. */
function topicsFor(m: Messages): { topics: HelpTopic[]; danger: string[] } {
  const a = m.public.assistant;
  const words = (pick: (x: Messages["public"]["assistant"]) => string) => [...new Set([...splitWords(pick(a)), ...splitWords(pick(en.public.assistant))])];
  const ids = ["register", "track", "after", "account", "privacy", "free", "languages", "write", "person", "laws"] as const;
  const topics: HelpTopic[] = ids.map((id) => ({ id, question: id, answer: id, actions: [], keywords: words((x) => x.topics[id].keywords) }));
  topics.push({ id: DANGER_TOPIC, question: "", answer: "", actions: [], keywords: [], urgent: true });
  return { topics, danger: words((x) => x.dangerWords) };
}

describe("normalise and splitWords", () => {
  it("lower-cases, drops punctuation and keeps Indian scripts with their vowel signs", () => {
    expect(normalise("  How do I TRACK it?! ")).toBe(" how do i track it ");
    expect(normalise("शिकायत, कैसे?")).toBe(" शिकायत कैसे ");
    expect(splitWords("Track, my cases , ,track")).toEqual(["track", "my cases"]);
    expect(splitWords("~Complaint, file")).toEqual(["~complaint", "file"]);
  });
});

describe("matchTopic", () => {
  const { topics, danger } = topicsFor(en);
  const match = (q: string) => matchTopic(q, topics, danger);

  it("finds the topic from the words typed, including word endings", () => {
    expect(match("how do I register a complaint")).toBe("register");
    expect(match("tracking my case status")).toBe("track");
    expect(match("is it free? do I have to pay")).toBe("free");
    expect(match("can I use Hindi")).toBe("languages");
    expect(match("I want to talk to a person")).toBe("person");
    expect(match("who can see my name")).toBe("privacy");
    expect(match("which law protects me")).toBe("laws");
  });

  it("lets a specific word beat the general word 'complaint', which alone still means registering", () => {
    expect(match("what is the status of my complaint")).toBe("track");
    expect(match("what happens after my complaint")).toBe("after");
    expect(match("complaint")).toBe("register");
  });

  it("puts danger first, whatever else is asked", () => {
    expect(match("he threatened me, how do I register")).toBe(DANGER_TOPIC);
    expect(match("I am not safe at home")).toBe(DANGER_TOPIC);
  });

  it("returns null when nothing matches or nothing is typed (the assistant then points to 14566)", () => {
    expect(match("what is the weather today")).toBeNull();
    expect(match("   ")).toBeNull();
  });

  it("matches in every site language, and English words on a non-English page", () => {
    const cases: [Messages, string, string][] = [
      [hi as Messages, "शिकायत कैसे दर्ज करें", "register"],
      [hi as Messages, "kya yeh muft hai", "free"],
      [hi as Messages, "शिकायत की स्थिति कैसे देखें", "track"],
      [hi as Messages, "शिकायत", "register"],
      [hi as Messages, "mujhe dhamki mili", DANGER_TOPIC],
      [mr as Messages, "तक्रार कशी नोंदवायची", "register"],
      [ta as Messages, "இது இலவசமா", "free"],
      [ta as Messages, "எனக்கு ஆபத்து", DANGER_TOPIC],
      [bn as Messages, "আমার কেস কোথায়", "track"],
      [bn as Messages, "track my complaint status", "track"],
    ];
    for (const [m, q, want] of cases) {
      const t = topicsFor(m);
      expect(matchTopic(q, t.topics, t.danger), q).toBe(want);
    }
  });

  it("does not take 'Kolkata' for a danger word in Tamil (கொல் is not a danger word on its own)", () => {
    const t = topicsFor(ta as Messages);
    expect(matchTopic("கொல்கத்தா", t.topics, t.danger)).not.toBe(DANGER_TOPIC);
  });
});
