import { expect, test } from "@playwright/test";
import { problems } from "./helpers";

test("saved dark mode survives repeated reloads, under the live security headers, with no errors", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = problems(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  const first = await page.goto("/");
  // Guard: e2e/serve.mjs must send public/_headers, or a policy violation could reach the live site untested.
  const policy = first?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("script-src 'self'");
  expect(policy).not.toContain("unsafe-eval");
  for (let i = 0; i < 40; i++) {
    await page.reload();
    await page.waitForTimeout(100);
    expect(errors).toEqual([]);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What the applicant wrote.");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  }
});

test("dark mode stays even when React has to re-render the page", async ({ page }) => {
  const errors = problems(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.route(/:4474\/$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(">Open the sample workspace</a>", ">Open the sample workspace now</a>") });
  });
  await page.goto("/");
  await expect.poll(() => errors.length).toBeGreaterThan(0); // the forced mismatch really happened
  await expect(page.getByRole("link", { name: "Open the sample workspace", exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors.filter((e) => !e.includes("#418"))).toEqual([]); // only the mismatch we forced
});
