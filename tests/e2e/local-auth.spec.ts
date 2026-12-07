import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./accessibility";

const mailbox = process.env.COXHOE_MAILBOX_URL ?? "http://127.0.0.1:55424";

async function latestAuthLink(email: string, previous?: string) {
  let link = "";
  await expect.poll(async () => {
    const inbox = await fetch(new URL("/api/v1/messages", mailbox), { signal: AbortSignal.timeout(3000) });
    if (!inbox.ok) return "";
    const { messages } = await inbox.json() as {
      messages: Array<{ ID: string; To: Array<{ Address: string }> }>;
    };
    const message = messages.find((entry) => entry.To.some((recipient) => recipient.Address === email));
    if (!message) return "";
    const payload = await fetch(new URL("/api/v1/message/" + message.ID, mailbox), { signal: AbortSignal.timeout(3000) });
    if (!payload.ok) return "";
    const content = await payload.json() as { HTML: string; Text: string };
    const match = (content.HTML || content.Text).match(/https?:\/\/[^\s"<>]+\/auth\/v1\/verify\?[^\s"<>]+/);
    link = match?.[0].replaceAll("&amp;", "&") ?? "";
    return link !== previous ? link : "";
  }, { timeout: 15_000 }).not.toBe("");
  const url = new URL(link);
  expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
  return url.href;
}

async function register(page: Page, email: string, password: string) {
  await page.goto("/register");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register\?status=sent$/);
  const confirmation = await latestAuthLink(email);
  await page.goto(confirmation);
  await expect(page).toHaveURL(/\/onboarding$/);
  return confirmation;
}

function syntheticId(id: string) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new Error("Invalid local test UUID");
  return id;
}

function trustedLocalSql(sql: string) {
  execFileSync("docker", ["exec", "supabase_db_coxhoe-strength", "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-c", sql]);
}

function setSyntheticAdmin(accountId: string, enabled: boolean) {
  const id = syntheticId(accountId);
  const sql = enabled
    ? `insert into public.user_roles (user_id, role) values ('${id}', 'admin')`
    : `delete from public.user_roles where user_id = '${id}'`;
  trustedLocalSql(sql);
}

test("local member, moderation, export and account deletion workflows", async ({ page }) => {
  test.skip(process.env.COXHOE_TEST_AUTH !== "1", "Run against the local Supabase stack and mailbox");
  test.setTimeout(90_000);
  const email = `auth-${randomUUID()}@example.com`;
  const alias = `Test lifter ${randomUUID().slice(0, 8)}`;
  const password = "Phase-one-test-password!";
  const newPassword = "Phase-one-updated-password!";
  const confirmation = await register(page, email, password);
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Log out" })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Display name").fill(alias);
  await page.getByLabel("Sex category").selectOption("female");
  await page.getByLabel("Age category").selectOption("30-39");
  await page.getByLabel("Age in years (optional)").fill("28");
  await page.getByLabel("Bodyweight (kg)").fill("80");
  await page.getByRole("radio", { name: "Show my rankings publicly" }).check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("matches your age");
  await expect(page.getByLabel("Display name")).toHaveValue(alias);
  await page.getByLabel("Age in years (optional)").clear();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("0 of 6 competition lifts completed", { exact: false })).toBeVisible();

  await page.goto("/my-lifts/new");
  await page.getByRole("combobox", { name: "Exercise", exact: true }).selectOption("weighted-pull-up");
  await expect(page.getByLabel("Bodyweight at attempt (kg)")).toHaveValue("80");
  await page.getByLabel("Load (kg)").fill("0");
  await page.getByLabel("Private notes (optional)").fill("Synthetic private note");
  await page.getByRole("checkbox", { name: "I confirm this is an actual one-repetition maximum." }).check();
  await page.getByRole("button", { name: "Record lift", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Lift recorded.");
  const adminContext = await page.context().browser()!.newContext({ baseURL: "http://localhost:3000", viewport: { width: 390, height: 844 } });
  try {
    const admin = await adminContext.newPage();
    await register(admin, `moderator-${randomUUID()}@example.com`, password);
    const response = await admin.request.get("/profile/export");
    const id: string = (await response.json()).account.id;
    setSyntheticAdmin(id, true);
    try {
      await admin.goto("/admin");
      const entry = admin.getByRole("listitem").filter({ has: admin.getByRole("heading", { name: new RegExp(alias) }) });
      await expect(entry).toBeVisible();
      expect(await admin.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      await expectAccessible(admin);
      await expect(admin.getByText("Synthetic private note")).toHaveCount(0);
      const reason = `Synthetic approval for ${alias}`;
      await entry.getByLabel("Decision reason").fill(reason);
      await entry.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(admin.getByRole("main").getByRole("status")).toContainText("Moderation decision recorded.");
      await expect(admin.getByText(reason, { exact: true })).toBeVisible();
    } finally {
      setSyntheticAdmin(id, false);
    }
  } finally {
    await adminContext.close();
  }

  await page.goto("/dashboard");
  await expect(page.getByText("1 of 6 competition lifts completed", { exact: false })).toBeVisible();
  await expect(page.getByText("Absolute PB 0 kg", { exact: true })).toBeVisible();

  await page.goto("/leaderboards/weighted-pull-up?mode=relative&sex=female&age=30-39");
  await expect(page.getByRole("row", { name: new RegExp(alias) })).toContainText("0%");
  await expect(page.getByText("Synthetic private note")).toHaveCount(0);
  await page.goto("/my-lifts");
  await page.getByRole("link", { name: "Correct lift" }).click();
  await page.getByLabel("Load (kg)").fill("10.25");
  await page.getByRole("checkbox", { name: /replaces my original lift/ }).check();
  await page.getByRole("button", { name: "Save correction" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Correction saved.");
  await expect(page.getByText(/Superseded/)).toBeVisible();
  await page.goto("/leaderboards/weighted-pull-up?mode=relative&sex=female&age=30-39");
  await expect(page.getByRole("row", { name: new RegExp(alias) })).toContainText("12.81%");

  await page.goto("/profile");
  await page.getByLabel("Bodyweight (kg)").fill("90");
  await page.getByRole("checkbox", { name: "Show my current profile bodyweight on public rankings" }).check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Profile saved.");
  await page.goto("/leaderboards/weighted-pull-up?mode=relative&sex=female&age=30-39");
  await expect(page.getByRole("row", { name: new RegExp(alias) }).getByRole("cell", { name: "90", exact: true })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(alias) })).toContainText("12.81%");
  await page.goto("/profile");
  await page.getByRole("radio", { name: "Keep my rankings private" }).check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Profile saved.");
  await page.goto("/leaderboards/weighted-pull-up?mode=relative&sex=female&age=30-39");
  await expect(page.getByRole("row", { name: new RegExp(alias) })).toHaveCount(0);

  await page.goto("/my-lifts");
  await page.getByText("Withdraw lift", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Remove this lift from eligible rankings" }).check();
  await page.getByRole("button", { name: "Confirm withdrawal" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Lift withdrawn.");
  await page.goto("/dashboard");
  await expect(page.getByText("0 of 6 competition lifts completed", { exact: false })).toBeVisible();

  await page.goto("/dashboard");
  await header.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();

  await page.goto("/leaderboards");
  await header.getByRole("button", { name: "Log out" }).click();
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page).toHaveURL(/\/forgot-password\?status=sent$/);
  await page.goto(await latestAuthLink(email, confirmation));
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Set a new password" }).click();
  await expect(page).toHaveURL(/\/login\?status=updated$/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/profile");
  await expectAccessible(page);
  const exportResponse = await page.request.get("/profile/export");
  expect(exportResponse.ok()).toBe(true);
  expect(exportResponse.headers()["cache-control"]).toBe("private, no-store");
  expect(exportResponse.headers()["content-disposition"]).toContain("attachment");
  const exported = await exportResponse.json();
  expect(exported.account.email).toBe(email);
  expect(exported.records.profile.display_name).toBe(alias);
  expect(exported.records.attempts.map((attempt: { status: string }) => attempt.status).sort())
    .toEqual(["superseded", "withdrawn"]);
  expect(exported.records.deletion_request).toBeNull();
  await page.getByRole("checkbox", { name: "I want to request deletion of my account and lift history" }).check();
  await page.getByRole("button", { name: "Request account deletion", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Your request is awaiting review.");
  const requestedExport = await page.request.get("/profile/export");
  const pending = await requestedExport.json();
  expect(pending.account.email).toBe(email);
  const deletion = syntheticId(pending.records.deletion_request.id);
  trustedLocalSql(`select private.complete_account_deletion('${deletion}')`);
  expect((await page.request.get("/profile/export")).status()).toBe(401);
});
