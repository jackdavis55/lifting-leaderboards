import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function expectAccessible(page: Page) {
  const report = await new AxeBuilder({ page })
    .include("header").include("main").include("footer").include('nav[aria-label="Mobile navigation"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
    .analyze();
  const violations = report.violations.map((entry) => ({
    rule: entry.id,
    description: entry.help,
    elements: entry.nodes.map((node) => node.target),
  }));
  expect(violations).toEqual([]);
}
