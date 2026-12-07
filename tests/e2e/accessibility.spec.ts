import { expect, test } from "@playwright/test";
import { expectAccessible } from "./accessibility";

test("public pages reflow at mobile and desktop widths", async ({ page }) => {
  for (const width of [320, 375, 430, 1280]) {
    await test.step(`${width}px viewport`, async () => {
      await page.setViewportSize({ width, height: 800 });
      for (const [route, heading] of [
        ["/", "Strength Leaderboard"],
        ["/leaderboards?mode=relative", "Overall Pound for Pound rankings"],
        ["/login", "Log in"],
      ]) {
        await page.goto(route);
        await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const navigation = width < 768 ? "Mobile navigation" : "Main navigation";
        await expect(page.getByRole("navigation", { name: navigation })).toBeVisible();
        if (width === 320 || width === 1280) await expectAccessible(page);
      }
    });
  }
});

test("keyboard users can skip navigation and scroll the mobile ranking table", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/leaderboards");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  if (process.env.COXHOE_TEST_AUTH !== "1") return;
  const rankings = page.getByRole("region", { name: "Overall absolute rankings" });
  for (let index = 0; index < 24; index++) {
    if (await rankings.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(rankings).toBeFocused();
  await expect(rankings).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => rankings.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});
