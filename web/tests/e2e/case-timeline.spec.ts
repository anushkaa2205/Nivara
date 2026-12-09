/**
 * Phase C (9 Dec 2026): the person's own case page, the staff Activity section, and closing and reopening.
 * C.1: a closed case cannot be moved back by a stage change; it is reopened with a reason.
 * C.2: the timeline is built from the append-only audit log; the person sees only their own safe steps (rule 1).
 * Needs PORTAL_ENABLED=true and PORTAL_API_KEY, like portal.spec.ts. Synthetic, non-graphic text only (rule 11).
 */
import { expect, test } from "@playwright/test";
import { assignToDemoCounsellor, complainantSignUp, dropIntegrationKeys, freshIp, releaseDemoAssignments, staffLogin } from "./helpers";

test.describe.configure({ mode: "serial" });
test.afterAll(dropIntegrationKeys);
test.afterAll(releaseDemoAssignments);

const CONSENT = { noticeVersion: "2026-11-v1", language: "en", textAnalysis: true, voiceAnalysis: true, shareWithCounsellor: true, followUpContact: false, audioRetention: false };
const START = { mode: "LIVE_TEXT", language: "en", consent: CONSENT, districtCode: "MH-PUN" };
const ACCOUNT = "Some people in our lane keep shouting insults at my family when we walk to the market, and they told us to stay away from the shop.";
const COMPLAINT = (messageIds: string[]) => ({
  complainant: { fullName: "Test Complainant", phone: "9876543210", email: "" },
  narrativeMessageIds: messageIds,
  incident: {
    when: { choice: "UNKNOWN", source: "ADDED" },
    where: { text: "", declined: true, source: "NOT_GIVEN" },
    who: { text: "", source: "NOT_GIVEN" },
    nature: { categories: ["INSULT_OR_HUMILIATION", "DENIED_ACCESS"], source: "ADDED" },
    evidence: { text: "", source: "NOT_GIVEN" },
    context: { text: "", source: "NOT_GIVEN" },
  },
  organised: false,
  attachmentsNotSubmitted: 0,
});

test.beforeAll(async () => {
  test.skip(process.env.PORTAL_ENABLED !== "true", "Nivara portal switched off");
});

test("the person's case page, the staff Activity, and close then reopen with a reason (C.1, C.2)", async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  const origin = baseURL ?? "http://localhost:3000";
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin });
  await page.goto("/");
  await complainantSignUp(page);

  // File a complaint through the portal relay (the same calls the journey makes).
  const start = await page.request.post("/api/portal/interactions", { data: START });
  expect(start.status()).toBe(201);
  const { interactionId: id } = (await start.json()) as { interactionId: string };
  const nar = await page.request.post(`/api/portal/interactions/${id}/narrative`, { data: { text: ACCOUNT } });
  const { messageIds } = (await nar.json()) as { messageIds: string[] };
  expect((await page.request.post(`/api/portal/interactions/${id}/complaint`, { data: COMPLAINT(messageIds) })).status()).toBe(200);
  const end = await page.request.post(`/api/portal/interactions/${id}/end`);
  const { docketNumber: docket } = (await end.json()) as { docketNumber: string };
  expect(docket).toMatch(/^NHAA-\d{4}-MH-\d{6}$/);

  // My cases names the complaint by the person's own categories and links to its page.
  await page.goto("/account");
  const row = page.locator("[data-testid=case-row]", { hasText: docket });
  await expect(row.getByTestId("case-link")).toHaveText("Insults or humiliation, Kept from a place, service or resource");
  await row.getByTestId("case-link").click();
  await expect(page).toHaveURL(new RegExp(`/account/cases/${docket}$`));
  await expect(page.getByTestId("case-docket")).toHaveText(docket);
  const steps = page.getByTestId("my-case-timeline");
  await expect(steps).toContainText("You registered this complaint");
  await expect(page.getByTestId("my-case")).not.toContainText(/SVI|band|critical|indicator|score/i);

  // Someone else's (or a made-up) reference number is simply not found.
  expect((await page.request.get("/account/cases/NHAA-2026-MH-999999")).status()).toBe(404);

  // Staff: the counsellor sees the Activity, closes the case, cannot move it back by a stage change, and reopens it.
  const caseId = await assignToDemoCounsellor(docket);
  await staffLogin(page, "COUNSELLOR");
  await page.goto(`/counsellor/case/${caseId}`);
  const activity = page.getByTestId("case-activity");
  await expect(activity.getByTestId("timeline")).toContainText("Complaint registered", { timeout: 30_000 });
  await expect(activity.locator("[data-actor=COMPLAINANT]").first()).toBeVisible();

  const closed = await page.request.patch(`/api/v1/staff/cases/${caseId}`, { data: { status: "CLOSED", closeReason: "Synthetic test: the person asked for the case to be closed." } });
  expect(closed.status()).toBe(200);
  const back = await page.request.patch(`/api/v1/staff/cases/${caseId}`, { data: { status: "UNDER_REVIEW" } });
  expect(back.status()).toBe(409);
  expect(((await back.json()) as { code?: string }).code).toBe("INVALID_TRANSITION");

  await page.reload();
  await page.getByTestId("reopen-case").click();
  await page.getByTestId("reopen-form").getByRole("textbox").fill("no");
  await page.getByTestId("reopen-form").getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByTestId("reopen-form").getByRole("alert")).toContainText("at least 5 characters");
  await page.getByTestId("reopen-form").getByRole("textbox").fill("Synthetic test: the person called again with new information.");
  await page.getByTestId("reopen-form").getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByTestId("case-message")).toContainText("The case was reopened.");
  await expect(activity.getByTestId("timeline")).toContainText("Case reopened");
  await expect(activity.getByTestId("timeline")).toContainText("Case closed");
  await expect(page.getByTestId("note-kind").filter({ hasText: /reopen/i }).first()).toBeVisible();
  // Reopening twice is refused: the case is no longer closed.
  expect((await page.request.post(`/api/v1/staff/cases/${caseId}/reopen`, { data: { reason: "Second try, should be refused." } })).status()).toBe(409);

  // The person (still signed in on this browser) sees the same steps, without names, notes or reasons.
  await page.goto(`/account/cases/${docket}`);
  await expect(steps).toContainText("Your case was closed");
  await expect(steps).toContainText("Your case was opened again");
  await expect(page.getByTestId("my-case")).not.toContainText(/Synthetic test|counsellor .*named|SVI|band/i);

  await page.context().clearCookies();
  await complainantSignUp(page); // a different person: the case is not theirs
  expect((await page.request.get(`/account/cases/${docket}`)).status()).toBe(404);
});
