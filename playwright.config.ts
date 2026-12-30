import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 45_000,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:4100", channel: "chrome", trace: "retain-on-failure" },
  webServer: {
    command: "node tools/dev.ts",
    url: "http://localhost:4103/agent-manifest.json",
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
