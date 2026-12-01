import { defineConfig } from "@playwright/test";
import path from "node:path";

// The end-to-end tests run their own servers on their own ports, with their own
// database, so they never touch data/accountable.db or a running dev server.
export const API_PORT = 8123;
export const WEB_PORT = 5183;
export const E2E_DB = path.resolve(__dirname, "data", "e2e", "accountable-e2e.db");

const env = {
  ACCOUNTABLE_DB: E2E_DB,
  API_PORT: String(API_PORT),
  WEB_PORT: String(WEB_PORT),
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run python -m accountable.seed --reset && uv run uvicorn accountable.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      env,
      timeout: 60_000,
    },
    {
      // --bypass-lock lets it run beside a developer's own `npm run dev`, on its own port.
      command: "npm run dev -w frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      env,
      timeout: 60_000,
    },
  ],
});
