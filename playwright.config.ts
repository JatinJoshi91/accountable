import { defineConfig } from "@playwright/test";

// Each worker starts its own backend, database and frontend (see e2e/servers.ts), so the
// tests never touch data/accountable.db or a running dev server, and workers run in parallel.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: "50%",
  retries: 0,
  forbidOnly: true,
  timeout: 30_000,
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
});
