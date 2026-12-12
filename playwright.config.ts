import { defineConfig, devices } from "@playwright/test";

const url = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: url },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url,
    timeout: 60_000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
