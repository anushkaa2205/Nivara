/**
 * The complainant's account pages (10 Dec 2026). Synthetic accounts only (rule 11); the sign-up code is read
 * from web/.mail-output, so run with SMTP off.
 */
import { expect, test } from "@playwright/test";
import { complainantSignUp, freshIp } from "./helpers";

test("the account pages show Sign out in plain sight, and it signs the person out (10 Dec 2026)", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": freshIp(), origin: baseURL ?? "http://localhost:3000" });
  await complainantSignUp(page);
  for (const path of ["/account", "/account/profile"]) {
    await page.goto(path);
    await expect(page.getByTestId("person-sign-out-button")).toBeVisible();
  }
  await page.getByTestId("person-sign-out-button").click();
  await expect(page).not.toHaveURL(/\/account(\/profile)?$/);
  expect((await page.request.get("/api/person/cases")).status()).toBe(401);
});
