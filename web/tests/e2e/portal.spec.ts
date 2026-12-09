/**
 * The portal journey (NIVARA_FLOW_AND_UI_PLAN.md §5–§8; complaint registration since 4 Dec 2026, earlier
 * P.9, N.4, N.7, N.8, N.11). Organising uses the analysis service when it runs; without it the draft is
 * empty and the person fills the details in, and every test here still passes.
 * Needs PORTAL_ENABLED=true and PORTAL_API_KEY (`npm run api:client -- --portal`, scopes include status:read
 * and questions:read; an older portal client: `npm run api:client -- --update-portal-scopes`); skipped
 * otherwise. All text is synthetic, respectful and non-graphic (CLAUDE.md rule 11).
 * Since 9 Dec 2026 filing needs a complainant account: `complainantSignUp` creates one (SMTP must be off, so the
 * sign-up code is written to web/.mail-output).
 */
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import hi from "../../messages/hi.json";
import { assignToDemoCounsellor, complainantSignUp, dropIntegrationKeys, freshIp, integrationSession, releaseDemoAssignments, staffLogin, withDb } from "./helpers";

test.describe.configure({ mode: "serial" });
test.afterAll(dropIntegrationKeys);
test.afterAll(releaseDemoAssignments);

const CONSENT = { noticeVersion: "2026-11-v1", language: "en", textAnalysis: true, voiceAnalysis: true, shareWithCounsellor: true, followUpContact: false, audioRetention: false };
const START = { mode: "LIVE_TEXT", language: "en", consent: CONSENT, districtCode: "MH-PUN" };
const ACCOUNT = "Last Tuesday evening, near the bus stop in our village, two men from the next lane shouted insults at my father and said they would burn our crops. My neighbour saw it.";
// A 1x1 PNG: sent with the complaint on Submit and kept on the case (C.6).
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const COMPLAINT = (messageIds: string[]) => ({
  complainant: { fullName: "Test Complainant", phone: "9876543210", email: "" },
  narrativeMessageIds: messageIds,
  incident: {
    when: { choice: "UNKNOWN", source: "ADDED" },
    where: { text: "", declined: true, source: "NOT_GIVEN" },
    who: { text: "", source: "NOT_GIVEN" },
    nature: { categories: [], source: "NOT_GIVEN" },
    evidence: { text: "", source: "NOT_GIVEN" },
    context: { text: "", source: "NOT_GIVEN" },
  },
  organised: false,
  attachmentsNotSubmitted: 0,
});

test.beforeAll(async ({ request }) => {
  test.skip(process.env.PORTAL_ENABLED !== "true", "Nivara portal switched off");
  expect((await request.post("/api/portal/interactions", { data: {} })).status()).toBe(401); // portal routes are on, and need a signed-in person
});

test("a signed-in person registers a complaint: account, organised draft, details from the profile, review, reference number, My cases, staff view (9 Dec 2026)", async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin: baseURL ?? "http://localhost:3000" });
  // Signed out, Register a complaint leads to sign-in first.
  await page.goto("/start");
  await expect(page).toHaveURL(/\/account\/sign-in\?next=%2Fstart|\/account\/sign-in\?next=\/start/);
  await complainantSignUp(page);
  await page.goto("/");
  await page.getByTestId("start").click();
  await expect(page).toHaveURL(/\/start$/);
  // Before you begin: the core agreement is ticked by the person, optional choices start off.
  await expect(page.getByTestId("district-name")).toBeVisible(); // from the profile, with "Change"
  await expect(page.getByTestId("consent-shareWithCounsellor")).toHaveAttribute("data-checked", "false");
  await page.getByTestId("continue").click();
  await expect(page.getByTestId("consent-needed")).toBeVisible();
  await page.getByTestId("consent-core").locator("label").click();
  await page.getByTestId("consent-shareWithCounsellor").locator("label").click();
  await page.getByTestId("continue").click();

  // Tell us what happened: nothing is sent while typing; Continue sends the account.
  await expect(page.getByTestId("tell")).toBeVisible();
  await expect(page.getByTestId("continue")).toBeDisabled();
  await page.getByTestId("account").fill(ACCOUNT);
  await page.getByTestId("attach-input").setInputFiles({ name: "gate.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByTestId("attach-item")).toContainText("gate.png");
  await page.getByTestId("continue").click();

  // Check the details (Organise and Details on one page since 9 Dec 2026): an AI-assisted draft of the person's own
  // words, or nothing organised; never a score.
  await expect(page.getByTestId("organise")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("ai-draft-note").or(page.getByTestId("not-organised"))).toBeVisible();
  // Every quoted line is the person's own words, word for word (rule 12).
  for (const q of await page.getByTestId("organised-fields").getByTestId("quote").allTextContents()) expect(ACCOUNT).toContain(q.trim());
  await expect(page.getByTestId("original-account")).toContainText("bus stop in our village");
  await expect(page.locator("[data-band]")).toHaveCount(0);
  await expect(page.getByText(/SVI|Critical|indicator|score/i)).toHaveCount(0);
  // Contact details come from the profile (9 Dec 2026), never typed again.
  await expect(page.getByTestId("full-name")).toHaveText("Test Complainant");
  await expect(page.getByTestId("phone")).toHaveText("9876543210");
  // "When" is the one required detail; "I don't remember" is a real answer.
  if (await page.getByTestId("when-UNKNOWN").isVisible()) await page.getByTestId("when-UNKNOWN").check();
  await page.getByTestId("continue").click();

  // Review: the whole complaint in the person's words; nothing registered until they confirm.
  await expect(page.getByTestId("review")).toBeVisible();
  await expect(page.getByTestId("review-account-text")).toContainText("bus stop in our village");
  await expect(page.getByTestId("review-files")).toContainText("gate.png");
  await expect(page.getByTestId("review")).not.toContainText(/SVI|band|indicator|score/i);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0); // "this is my account" not ticked yet
  await page.getByTestId("mine").check();
  await page.getByTestId("submit").click();
  await page.getByTestId("confirm-yes").click();
  const docket = ((await page.getByTestId("docket").textContent({ timeout: 60_000 })) ?? "").trim();
  expect(docket).toMatch(/^NHAA-\d{4}-MH-\d{6}$/);
  await expect(page.getByTestId("registered-on")).toBeVisible();

  await withDb(async (db) => {
    const c = await db.collection("cases").findOne({ docketNumber: docket });
    expect(c?.isPortal).toBe(true);
    expect(typeof c?.complaintEnc).toBe("string"); // stored encrypted
    expect(String(c?.complaintEnc)).not.toContain("bus stop");
    const i = await db.collection("interactions").findOne({ caseId: c?._id });
    expect(i?.channel).toBe("CHATBOT");
    expect(i?.status).toBe("ENDED");
    // No chatbot: the portal asks nothing, so the server recorded no assistant lines.
    expect(await db.collection("messages").countDocuments({ interactionId: i?._id, sender: "OPERATOR" })).toBe(0);
    expect(await db.collection("messages").countDocuments({ interactionId: i?._id, sender: "VICTIM" })).toBeGreaterThanOrEqual(1);
    // C.6: the picked file is on the case, encrypted (name and content), checked as a PNG.
    const files = await db.collection("case_attachments").find({ caseId: c?._id }).toArray();
    expect(files).toHaveLength(1);
    expect(files[0]?.mime).toBe("image/png");
    expect(String(files[0]?.fileNameEnc)).not.toContain("gate");
  });

  await page.getByTestId("track-this").click();
  await expect(page).toHaveURL(/\/account$/);
  const row = page.locator("[data-testid=case-row]", { hasText: docket });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row.locator("[data-status]")).toHaveAttribute("data-status", "NEW");
  await expect(page.getByTestId("my-cases")).not.toContainText(/SVI|band|critical/i);
  // The case page lists the document they added, and they can download their own file.
  await row.getByTestId("case-link").click();
  await expect(page.getByTestId("my-case-document")).toContainText("gate.png");
  const own = await page.request.get((await page.getByTestId("my-case-document").getAttribute("href")) ?? "");
  expect(own.status()).toBe(200);
  expect(own.headers()["content-disposition"]).toMatch(/^attachment/);
  // The phone number is now fixed in the profile.
  await page.goto("/account/profile");
  await page.getByTestId("profile-edit").click(); // the details show as rows until "Change" opens the form
  await expect(page.getByTestId("profile-phone")).toHaveAttribute("readonly", "");

  // Staff: the counsellor sees the complaint (sharing was allowed) and, as the assigned counsellor, the contact details.
  const caseId = await assignToDemoCounsellor(docket); // counsellors see only their own cases (A.6b)
  await staffLogin(page, "COUNSELLOR");
  await page.goto(`/counsellor/case/${caseId}`);
  await expect(page.getByTestId("complaint-panel")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("complaint-description")).toContainText("bus stop in our village");
  await expect(page.getByTestId("complaint-document")).toContainText("gate.png");
  await page.getByTestId("show-contact").click();
  await expect(page.getByTestId("contact-details")).toContainText("9876543210");
  await page.goto("/counsellor");
  await page.getByTestId("queue-search").fill(docket);
  await expect(page.locator("[data-testid=queue-row]", { hasText: docket })).toBeVisible({ timeout: 30_000 });
});

test("relay shape: no sender, no questions, the person's own words only, nothing about the assessment; old routes gone (plan §7, §8.3)", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin: baseURL ?? "http://localhost:3000" });
  await page.goto("/");
  await complainantSignUp(page);
  const start = await page.request.post("/api/portal/interactions", { data: START });
  expect(start.status()).toBe(201);
  const s = (await start.json()) as { interactionId: string; question: { text: string } | null };
  expect(Object.keys(s)).toEqual(["interactionId", "question"]);
  expect(s.question).toBeNull(); // 4 Dec 2026: the portal asks no questions
  const id = s.interactionId;
  // Complaint registration (4 Dec 2026): the account, the organised draft, the complaint.
  const nar = await page.request.post(`/api/portal/interactions/${id}/narrative`, { data: { text: ACCOUNT } });
  expect(nar.status()).toBe(200);
  const n1 = (await nar.json()) as { messageIds: string[] };
  expect(Object.keys(n1).sort()).toEqual(["emergency", "messageIds", "ok", "showEmergencyPanel"]);
  const org = await page.request.post(`/api/portal/interactions/${id}/organise`, { data: { messageIds: n1.messageIds } });
  expect(org.status()).toBe(200);
  const draft = (await org.json()) as { organised: boolean; fields: Record<string, { status: string; quotes: string[] }> };
  expect(Object.keys(draft).sort()).toEqual(["fields", "organised"]);
  for (const f of Object.values(draft.fields)) for (const q of f.quotes) expect(ACCOUNT).toContain(q); // rule 12
  expect(JSON.stringify(draft)).not.toMatch(/svi|band|indicator|score/i);
  expect((await page.request.post(`/api/portal/interactions/${id}/complaint`, { data: { ...COMPLAINT(n1.messageIds), complainant: { fullName: "T", phone: "123" } } })).status()).toBe(400);
  const saved = await page.request.post(`/api/portal/interactions/${id}/complaint`, { data: COMPLAINT(n1.messageIds) });
  expect(saved.status()).toBe(200);
  expect(Object.keys((await saved.json()) as object).sort()).toEqual(["emergency", "ok", "showEmergencyPanel"]);
  // A visitor can never write the assistant's lines.
  expect((await page.request.post(`/api/portal/interactions/${id}/messages`, { data: { sender: "OPERATOR", text: "Are you safe?" } })).status()).toBe(400);
  const m = await page.request.post(`/api/portal/interactions/${id}/messages`, { data: { text: "They said they will come back tonight." } });
  expect(m.status()).toBe(200);
  expect(Object.keys((await m.json()) as object).sort()).toEqual(["emergency", "ok", "question", "showEmergencyPanel"]);
  const n = await page.request.post(`/api/portal/interactions/${id}/next-question`);
  expect(n.status()).toBe(200);
  expect(Object.keys((await n.json()) as object)).toEqual(["question"]);
  expect((await page.request.get("/api/portal/library")).status()).toBe(404);
  expect((await page.request.post(`/api/portal/interactions/${id}/recording`, { data: { scenarioId: "S047" } })).status()).toBe(404);
  const end = await page.request.post(`/api/portal/interactions/${id}/end`);
  expect(end.status()).toBe(200);
  expect(Object.keys((await end.json()) as object)).toEqual(["docketNumber"]);
});

test("a browser may only touch its own cases; cross-site posts are refused; a normal key cannot ask for the portal tag (plan §7, M.7)", async ({ page, browser, request, baseURL }) => {
  const origin = baseURL ?? "http://localhost:3000";
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin });
  await page.goto("/");
  await complainantSignUp(page);
  const start = await page.request.post("/api/portal/interactions", { data: START });
  const { interactionId } = (await start.json()) as { interactionId: string };

  const other = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": freshIp(), origin } });
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/messages`, { data: { text: "hello" } })).status()).toBe(404);
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/next-question`)).status()).toBe(404);
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/end`)).status()).toBe(404);
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/narrative`, { data: { text: "hello" } })).status()).toBe(404);
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/organise`, { data: { messageIds: ["a".repeat(24)] } })).status()).toBe(404);
  expect((await other.request.post(`${origin}/api/portal/interactions/${interactionId}/complaint`, { data: COMPLAINT(["a".repeat(24)]) })).status()).toBe(404);
  await other.close();

  const crossSite = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": freshIp(), origin: "https://evil.example" } });
  expect((await crossSite.request.post(`${origin}/api/portal/interactions`, { data: START })).status()).toBe(403);
  await crossSite.close();

  expect((await page.request.post(`/api/portal/interactions/${interactionId}/end`)).status()).toBe(200);

  const v = await integrationSession(request);
  const started = await request.post("/api/v1/integration/interactions", { headers: v.headers, data: { channel: "CHATBOT", language: "en", consent: CONSENT, isPortal: true } });
  expect(started.status()).toBe(201);
  const s2 = (await started.json()) as { interactionId: string };
  await withDb(async (db) => {
    const i = await db.collection("interactions").findOne({ _id: new mongoose.Types.ObjectId(s2.interactionId) });
    expect(i?.isPortal ?? false).toBe(false);
  });
});

test("My cases shows only the person's own complaints; the old tracking addresses lead there (9 Dec 2026)", async ({ page, request, baseURL }) => {
  test.setTimeout(120_000);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin: baseURL ?? "http://localhost:3000" });
  expect((await page.request.get("/api/person/cases")).status()).toBe(401);
  // A case another system created never appears in a person's list.
  const v = await integrationSession(request, {});
  await complainantSignUp(page);
  const mine = (await (await page.request.get("/api/person/cases")).json()) as { items: { docketNumber: string }[] };
  expect(mine.items.some((c) => c.docketNumber === v.docketNumber)).toBe(false);
  expect(JSON.stringify(mine)).not.toMatch(/svi|band|indicator/i);
  await page.goto("/track/NHAA-2026-MH-999999");
  await expect(page).toHaveURL(/\/account$/);
  expect((await page.request.get("/api/portal/track?docket=NHAA-2026-MH-999999")).status()).toBe(404);
});

test("switching to Hindi changes the header, the portal and the login page (P-D7, AC-LANG-05)", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const origin = baseURL ?? "http://localhost:3000";
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin });
  await complainantSignUp(page); // filing needs an account (9 Dec 2026); signing up sets English, so switch after
  await page.goto("/");
  const switcher = page.getByTestId("language-switcher").first();
  if (await switcher.isVisible()) await switcher.click();
  else {
    // On a phone the switcher sits in the menu.
    await page.getByTestId("menu-toggle").click();
    await page.getByTestId("language-switcher").last().click();
  }
  await page.getByTestId("language-option-hi").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi", { timeout: 20_000 });
  await expect(page.getByTestId("quick-exit")).toContainText(hi.public.header.quickExit);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await page.getByTestId("start").click();
  await expect(page.getByTestId("begin")).toContainText(hi.portal.begin.title);
  await page.getByTestId("consent-core").locator("label").click();
  await page.getByTestId("continue").click();
  await expect(page.getByTestId("tell")).toContainText(hi.portal.tell.title);
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hi.login.title);
  await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: origin }]);
});

test("Quick exit leaves the site and Back does not return (P-D6)", async ({ page }) => {
  await page.route("https://www.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>neutral</title>neutral" }));
  await page.goto("about:blank");
  await page.goto("/");
  await page.getByTestId("quick-exit").click();
  await expect(page).toHaveURL(/^https:\/\/www\.google\.com/);
  await page.goBack();
  await expect(page).not.toHaveURL(/localhost:3000\/$/);
});

test("analytics can include, exclude or isolate portal cases (M.7)", async ({ page }) => {
  await staffLogin(page, "NHAA_SUPERVISOR");
  await page.goto("/supervisor/cases");
  for (const portal of ["include", "exclude", "only"]) expect((await page.request.get(`/api/v1/staff/analytics/summary?portal=${portal}`)).status()).toBe(200);
  expect((await page.request.get("/api/v1/staff/analytics/summary?portal=maybe")).status()).toBe(400);
});

test("a portal case in Pune reaches the police portal after approval (plan §8.4)", async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin: baseURL ?? "http://localhost:3000" });
  await page.goto("/");
  await complainantSignUp(page);
  const start = await page.request.post("/api/portal/interactions", { data: START });
  const { interactionId } = (await start.json()) as { interactionId: string };
  // A statement the rules read as a threat to life: OV-4, High, with a police-intervention proposal.
  await page.request.post(`/api/portal/interactions/${interactionId}/messages`, { data: { text: "They said if I do not withdraw the complaint I will not live long." } });
  const { docketNumber } = (await (await page.request.post(`/api/portal/interactions/${interactionId}/end`)).json()) as { docketNumber: string };

  const caseId = await assignToDemoCounsellor(docketNumber); // counsellors see only their own cases (A.6b)
  await staffLogin(page, "COUNSELLOR");
  const recs = (await (await page.request.get(`/api/v1/staff/recommendations?status=PROPOSED&limit=100`)).json()) as { items: { id: string; type: string; docketNumber: string }[] };
  const police = recs.items.find((r) => r.docketNumber === docketNumber && r.type === "POLICE_INTERVENTION");
  expect(police, "a police proposal for the case").toBeTruthy();
  const decision = await page.request.post(`/api/v1/staff/recommendations/${police!.id}/decision`, { data: { decision: "APPROVE" } });
  expect(decision.status()).toBe(200);

  await staffLogin(page, "POLICE_LIAISON");
  await page.goto("/police");
  const row = page.locator("[data-testid=referral-row]", { hasText: docketNumber });
  await expect(row).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("body")).not.toContainText(/not live long/); // never the narrative (rule 8)
  expect((await page.request.get(`/api/v1/staff/cases/${caseId}`)).status()).toBe(403);

  // The arranged support is what the person's My cases list shows (9 Dec 2026; it lists registered complaints).
  await withDb(async (db) => {
    const c = await db.collection("cases").findOne({ docketNumber });
    expect(await db.collection("recommendations").countDocuments({ caseId: c?._id, type: "POLICE_INTERVENTION", status: "APPROVED" })).toBe(1);
  });
});
