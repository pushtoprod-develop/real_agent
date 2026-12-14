import { defineConfig, devices } from "@playwright/test";

// Public-route checks use synthetic keys and never authenticate or write data.
const localEnv = {
  APP_ENV: "local",
  NEXT_PUBLIC_WORKSPACE_MODE: "supabase",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_playwright",
  SUPABASE_SECRET_KEY: "sb_secret_playwright",
  APP_URL: "http://127.0.0.1:3100",
};

if (
  (process.env.APP_ENV && process.env.APP_ENV !== "local") ||
  (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "development") ||
  (process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
) {
  throw new Error("Browser tests require an isolated local environment.");
}

const url = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: url },
  webServer: {
    env: localEnv,
    command:
      "npm run build && npm run start -- --hostname 127.0.0.1 --port 3100",
    url,
    timeout: 180_000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
