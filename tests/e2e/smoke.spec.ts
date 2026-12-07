import { expect, test } from "@playwright/test";

test("mobile home and public rankings are navigable at 320 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Strength Leaderboard" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Overall absolute leaders" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Rankings" }).click();
  await expect(page.getByRole("heading", { name: "Overall absolute rankings" })).toBeVisible();
  if (process.env.COXHOE_TEST_AUTH === "1") {
    await expect(page.getByRole("row", { name: /Sample Alpha.*590/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /Sample Beta.*460/ })).toBeVisible();
    await expect(page.getByText("Sample Private")).toHaveCount(0);
    await page.getByRole("link", { name: "Pound for Pound", exact: true }).click();
    const betaRank = page.getByRole("row", { name: /Sample Beta.*766.67%/ }).getByRole("cell").first();
    const alphaRank = page.getByRole("row", { name: /Sample Alpha.*737.5%/ }).getByRole("cell").first();
    await expect(betaRank).toBeVisible();
    await expect(page.getByRole("row", { name: /Sample Beta.*766.67%/ })
      .getByRole("cell", { name: "80 kg 133.33%", exact: true })).toBeVisible();
    await expect(alphaRank).toBeVisible();
    expect(Number(await betaRank.textContent())).toBeLessThan(Number(await alphaRank.textContent()));
    await page.getByRole("link", { name: "Deadlift", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Deadlift Pound for Pound rankings" })).toBeVisible();
    await page.getByLabel("Sex category").selectOption("female");
    await page.getByLabel("Age category").selectOption("18-29");
    await expect(page.getByRole("checkbox", { name: "Verified only" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "Bodyweight (kg)" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Verification" })).toHaveCount(0);
    await expect(page.getByText("Self-reported", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/\?mode=relative&sex=female&age=18-29$/);
    await expect(page.getByRole("row", { name: /Sample Beta/ })
      .getByRole("cell", { name: "140 kg 233.33%", exact: true })).toBeVisible();
    await expect(page.getByRole("row", { name: /Sample Alpha/ })).toHaveCount(0);
  }
});

test("member and admin routes require a verified session", async ({ page }) => {
  for (const route of ["/dashboard", "/onboarding", "/my-lifts", "/my-lifts/new", "/profile", "/admin", "/reset-password"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(page.getByLabel("Email address")).toBeVisible();
  const exported = await page.request.get("/profile/export");
  expect(exported.status()).toBe(401);
  expect(exported.headers()["cache-control"]).toBe("private, no-store");
});
