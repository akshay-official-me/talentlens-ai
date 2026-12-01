import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => { await page.goto("/"); await page.evaluate(() => localStorage.clear()); await page.reload(); });

async function screen(page: Page) { await page.getByRole("button", { name: "Screen the sample candidates" }).click(); await expect(page.getByRole("article").first()).toBeVisible(); }

test("onboarding: sample screens eight candidates, blind by default, nobody decided", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /See why a resume fits/ })).toBeVisible();
  await expect(page.getByText("No screen yet")).toBeVisible();
  await screen(page);
  await expect(page.getByRole("article")).toHaveCount(8);
  await expect(page.getByRole("article").first()).toContainText("Candidate C-");
  await expect(page.getByText("8 of 8 still need your decision")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Priya");
  await expect(page.locator(".eyebrow", { hasText: "Keyword matcher (demo heuristic, not an AI model)" })).toBeVisible();
});

test("blind mode toggles identity details", async ({ page }) => {
  await screen(page);
  await page.getByRole("switch").click();
  await expect(page.getByRole("article", { name: /Priya Raghunathan/ })).toBeVisible();
  await expect(page.getByRole("article", { name: /Priya Raghunathan/ })).toContainText("Age 34");
  await page.getByRole("switch").click();
  await expect(page.getByRole("article", { name: /Priya/ })).toHaveCount(0);
});

test("evidence shows the exact resume line and a reviewer can override it", async ({ page }) => {
  await screen(page);
  const card = page.getByRole("article", { name: /Candidate C-04/ });
  await card.getByText(/Evidence by requirement/).click();
  await expect(card).toContainText("Partial evidence");
  await card.getByLabel("Your assessment").first().selectOption("met");
  await expect(card.getByText("Edited by reviewer")).toBeVisible();
});

test("bias check flags the job ad and a one-click fix clears the flag", async ({ page }) => {
  await expect(page.getByRole("list", { name: "Biased wording found" }).getByRole("listitem")).toHaveCount(6);
  await page.getByRole("button", { name: /Replace with “skilled”/ }).click();
  await expect(page.getByRole("list", { name: "Biased wording found" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.locator("#jd")).toHaveValue(/skilled analyst/);
});

test("bias check: a repeated phrase is flagged each time and every fix button keeps working", async ({ page }) => {
  await page.locator("#jd").fill("We need a young and dynamic lead. Young professionals at Young Systems; send a photo. Young, young.");
  const list = page.getByRole("list", { name: "Biased wording found" }).getByRole("listitem");
  const start = await list.count();
  expect(start).toBeGreaterThanOrEqual(4);
  for (let left = start; left > 0; left--) {
    await expect(list).toHaveCount(left);
    await list.first().getByRole("button").click();
  }
  await expect(page.getByRole("list", { name: "Biased wording found" })).toHaveCount(0);
});

test("changing requirements marks the screen stale; invalid requirements show an error", async ({ page }) => {
  await screen(page);
  await page.getByLabel("Requirement 1 name").fill("At least five years analysing data");
  await expect(page.getByText(/changed after this screen/)).toBeVisible();
  await page.getByLabel("Requirement 7 keywords").fill("");
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "needs at least one keyword" })).toBeVisible();
});

test("fairness panel and time-saved example render, with labels", async ({ page }) => {
  await screen(page);
  await expect(page.getByRole("heading", { name: /Fairness check/ })).toBeVisible();
  await expect(page.getByText(/at most 0 points/)).toBeVisible();
  await expect(page.getByText(/not measurements from any real agency/)).toBeVisible();
  await page.getByLabel("Applicants for one role").fill("200");
  await expect(page.getByRole("status").filter({ hasText: "hours" })).toContainText("13.3 hours");
});

test("human gate blocks export until every candidate is decided; then exports a CSV with reasons", async ({ page }) => {
  await screen(page);
  const dl = page.getByRole("button", { name: "Download shortlist CSV" });
  await expect(dl).toBeDisabled();
  const cards = page.getByRole("article");
  for (let i = 0; i < 8; i++) {
    const card = cards.nth(i);
    if (i < 2) { await card.getByRole("button", { name: /^Shortlist:/ }).click(); await card.getByLabel(/Reason in your words/).fill(`Strong evidence, reviewed ${i}`); }
    else await card.getByRole("button", { name: /^Hold:/ }).click();
  }
  await page.getByLabel("Reviewer name").fill("Jordan Reyes");
  await expect(dl).toBeDisabled();
  await page.getByLabel(/I read the evidence/).check();
  await expect(dl).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent("download"), dl.click()]);
  const text = (await import("node:fs")).readFileSync(await download.path(), "utf8");
  expect(text).toContain("Strong evidence, reviewed 0");
  expect(text.trim().split("\r\n")).toHaveLength(3);
  expect(text).not.toContain("Priya");
});

test("a decision can be reversed and declined needs a reason", async ({ page }) => {
  await screen(page);
  const card = page.getByRole("article").first();
  await card.getByRole("button", { name: /^Not shortlisted:/ }).click();
  await expect(card.getByLabel(/required for the export/)).toBeVisible();
  await card.getByRole("button", { name: /^Not shortlisted:/ }).click();
  await expect(card.getByLabel(/required for the export/)).toHaveCount(0);
});

test("BYOK needs a key before running and the key is never stored", async ({ page }) => {
  await page.getByRole("radio", { name: /own key/i }).click();
  await expect(page.getByRole("button", { name: "Screen candidates" })).toBeDisabled();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
  await expect(page.getByRole("button", { name: "Screen candidates" })).toBeEnabled();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  expect(stored).not.toContain("sk-test");
  await page.reload();
  await page.getByRole("radio", { name: /own key/i }).click();
  await expect(page.getByLabel("API key")).toHaveValue("");
});

test("adding a candidate validates input and escapes markup", async ({ page }) => {
  await screen(page);
  await page.getByRole("button", { name: "Add candidate" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter a name" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("<img src=x onerror=alert(1)> Test");
  await page.getByLabel("Resume text").fill("- Analyst with 6 years of analytics experience; wrote SQL and Tableau dashboards for freight and logistics teams.");
  await page.getByRole("button", { name: "Add candidate" }).click();
  await expect(page.getByRole("article")).toHaveCount(9);
  expect(await page.locator("main img").count()).toBe(0);
});

test.describe("theme survives hydration", () => {
  const errs = (page: Page) => { const e: string[] = []; page.on("console", (m) => { if (m.type() === "error") e.push(m.text()); }); page.on("pageerror", (x) => e.push(String(x))); return e; };
  test("saved dark choice persists after reload, no hydration error", async ({ page }) => {
    const e = errs(page);
    await page.evaluate(() => localStorage.setItem("theme", "dark")); await page.reload(); await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveClass(/dark/);
    expect(e.filter((x) => /418|hydrat/i.test(x))).toEqual([]);
  });
  test("OS dark preference applies on load", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark" }); const page = await ctx.newPage(); const e = errs(page);
    await page.goto("/"); await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveClass(/dark/);
    expect(e.filter((x) => /418|hydrat/i.test(x))).toEqual([]);
    await ctx.close();
  });
});
