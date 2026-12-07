import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { actionTimeout: 10_000, baseURL: "http://localhost:3000", ...devices["Desktop Chrome"] },
  webServer: {
    command: "npm run dev -- --hostname localhost",
    url: "http://localhost:3000",
    reuseExistingServer: process.env.COXHOE_REUSE_DEV_SERVER === "1",
  },
});
