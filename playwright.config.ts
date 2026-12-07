import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  webServer: { command: "node e2e/serve.mjs", url: "http://localhost:4474", reuseExistingServer: false, timeout: 60_000 },
  use: { baseURL: "http://localhost:4474" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
