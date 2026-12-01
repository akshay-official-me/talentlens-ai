import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  webServer: { command: "npx --yes serve out -l 4474", url: "http://localhost:4474", reuseExistingServer: true, timeout: 60_000 },
  use: { baseURL: "http://localhost:4474" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
