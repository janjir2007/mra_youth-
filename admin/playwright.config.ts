import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// Fresh random passwords for the throwaway E2E admins. They are never printed or saved.
// Set once in the runner; workers and web servers inherit them.
process.env.E2E_ADMIN_PASSWORD ||= randomBytes(18).toString("base64url");
process.env.E2E_STAFF_PASSWORD ||= randomBytes(18).toString("base64url");

const ADMIN = "http://localhost:3261";
const API = "http://localhost:4201";

export default defineConfig({
  testDir: "./e2e",
  // One shared database: run tests one at a time
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: ADMIN,
    locale: "mn-MN",
    // Not Ulaanbaatar on purpose: the admin must still show Ulaanbaatar times
    timezoneId: "America/New_York",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "e2e", testMatch: /.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
    { name: "screenshots", testMatch: /screenshots\.shot\.ts/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      command: "node e2e/start-backend.cjs",
      url: `${API}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "pipe",
    },
    {
      // Production build in its own folder, pointed at the E2E backend
      command: "npx next build && npx next start -p 3261",
      url: `${ADMIN}/login`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { NEXT_DIST_DIR: ".next-e2e", NEXT_PUBLIC_API_URL: API },
    },
  ],
});
