/**
 * The help assistant (9 Dec 2026): a round launcher on every complainant page opens a panel over the page without
 * leaving it; AI answers are labelled and their buttons come from the written topics; a failed request gives the
 * written answer; danger gets the written 112 / 14566 answer without asking the server; axe WCAG 2.1 AA on the panel.
 * The server's answer is mocked here: tests/unit/assistant-*.test.ts cover the real checks.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";

test("the round launcher is on the public pages and opens the panel without leaving the page", async ({ page }) => {
  for (const path of ["/", "/track", "/account/sign-in"]) {
    await page.goto(path);
    const launcher = page.getByTestId("help-assistant-open");
    await expect(launcher).toBeVisible();
    const box = (await launcher.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    const url = page.url();
    await launcher.click();
    await expect(page.getByTestId("help-assistant")).toHaveAttribute("data-open", "true");
    await expect(page.getByTestId("help-assistant-input")).toBeFocused();
    expect(page.url()).toBe(url);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-assistant")).toHaveAttribute("data-open", "false");
    await expect(launcher).toBeFocused();
  }
});

test("labels AI answers, falls back to written answers, and keeps danger away from the server", async ({ page }) => {
  const asked: string[] = [];
  let reply: "ai" | "fail" = "ai";
  await page.route("**/api/assistant", async (route) => {
    asked.push(JSON.parse(route.request().postData() ?? "{}").question);
    if (reply === "fail") return route.fulfill({ status: 503, body: "" });
    return route.fulfill({ json: { kind: "ai", answer: "Yes, registering costs nothing.", topicIds: ["register"] } });
  });
  await page.goto("/");
  await page.getByTestId("help-assistant-open").click();
  await expect(page.getByTestId("help-assistant-greeting")).toContainText(en.public.assistant.greeting);

  await page.getByTestId("help-assistant-input").fill("do I have to pay to file");
  await page.keyboard.press("Enter");
  const aiAnswer = page.getByTestId("help-assistant-answer").last();
  await expect(aiAnswer).toHaveAttribute("data-kind", "ai");
  await expect(aiAnswer).toContainText("Yes, registering costs nothing.");
  await expect(aiAnswer.getByTestId("help-assistant-ai-label")).toContainText(en.public.assistant.aiLabel);
  await expect(aiAnswer.locator('a[href="/start"]')).toBeVisible(); // the button comes from the written topic

  reply = "fail";
  await page.getByTestId("help-assistant-input").fill("how do I track my case status");
  await page.keyboard.press("Enter");
  const written = page.getByTestId("help-assistant-answer").last();
  await expect(written).toHaveAttribute("data-kind", "written");
  await expect(written).toHaveAttribute("data-topic", "track");

  await page.getByTestId("help-assistant-input").fill("someone threatened me");
  await page.keyboard.press("Enter");
  const danger = page.getByTestId("help-assistant-answer").last();
  await expect(danger).toHaveAttribute("data-kind", "danger");
  await expect(danger.locator('a[href="tel:112"]')).toBeVisible();
  expect(asked).toEqual(["do I have to pay to file", "how do I track my case status"]);

  const results = await new AxeBuilder({ page }).include('[data-testid="help-assistant"]').withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
