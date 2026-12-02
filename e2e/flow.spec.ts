import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { IDENTITY, open, problems, saved, signIn } from "./helpers";

test("create a role, screen a new resume, decide, sign off, export and share", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  const bad = problems(page);
  await page.goto("/app/new/");
  await page.getByRole("button", { name: "Fill with a sample" }).click();
  await page.getByRole("button", { name: "Create role" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Supply Chain/ })).toBeVisible();
  const id = new URL(page.url()).searchParams.get("id")!;

  await page.goto(`/app/talent/?add=${id}`);
  await page.getByLabel("Full name, as on the resume").fill("Zelda Quimby");
  await page.getByRole("textbox", { name: "Resume text" }).fill("Zelda Quimby\nzelda.quimby@example.org\nData analyst with 6 years writing SQL on Postgres and building Tableau dashboards for a logistics firm.");
  await expect(page.getByTestId("redaction-preview")).not.toContainText(/Zelda|Quimby|example\.org/i);
  await page.getByRole("button", { name: "Add candidate" }).click();

  await open(page, id);
  await page.getByRole("button", { name: "Run the screen" }).click();
  await page.getByRole("button", { name: /^Review Candidate/ }).click();
  await expect(page.locator("main")).not.toContainText(/Zelda|Quimby/);
  await page.getByRole("button", { name: "Shortlist", exact: true }).click();
  await page.getByRole("textbox", { name: /^Reason for/ }).fill("SQL and dashboard evidence is direct.");

  await open(page, id, "shortlist");
  const sign = page.getByRole("button", { name: /^Sign off as/ });
  await expect(page.getByRole("button", { name: "Shortlist CSV" })).toHaveCount(0);
  await expect(sign).toBeDisabled();
  await page.getByRole("checkbox", { name: /I read the evidence/ }).check();
  await sign.click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Shortlist CSV" }).click()]);
  const csv = readFileSync((await file.path())!, "utf8");
  expect(csv).toContain("SQL and dashboard evidence is direct.");
  expect(csv).not.toMatch(/Zelda|Quimby|example\.org/i);
  await page.getByRole("button", { name: "Share link (names off)" }).click();
  await page.goto((await page.getByTestId("share-link").innerText()).trim());
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Zelda|Quimby|SQL and dashboard evidence is direct/);
  expect(bad).toEqual([]);
});

test("blind review hides identity everywhere on the role until it is turned off", async ({ page }) => {
  await signIn(page);
  for (const tab of ["candidates", "compare", "fairness", "shortlist", "job"]) {
    await open(page, "ro-1", tab);
    expect(await page.locator("body").innerText(), tab).not.toMatch(IDENTITY);
  }
  await open(page, "ro-1");
  const closed = page.getByRole("button", { name: /^Review Candidate/ });
  await expect(closed).toHaveCount(8);
  while (await closed.count()) await closed.first().click();
  expect(await page.locator("main").innerText()).not.toMatch(IDENTITY);
  await page.goto("/app/talent/");
  expect(await page.locator("main").innerText()).not.toMatch(IDENTITY);
  await page.getByRole("searchbox", { name: "Search redacted text" }).fill("Priya");
  await expect(page.getByRole("status").filter({ hasText: /^0 of/ })).toBeVisible();
  await open(page, "ro-1");
  await page.getByRole("switch", { name: "Blind review" }).uncheck();
  await expect(page.getByRole("heading", { name: /Priya Raghunathan/ })).toBeVisible();
});

test("a reason that names the candidate is masked, not rewritten, when blind review comes back on", async ({ page }) => {
  await signIn(page);
  await open(page, "ro-1");
  const blind = page.getByRole("switch", { name: "Blind review" });
  await blind.uncheck();
  await page.getByRole("button", { name: "Review Priya Raghunathan" }).click();
  const words = "Priya showed strong SQL evidence.";
  await page.getByRole("textbox", { name: "Reason for Priya Raghunathan" }).fill(words);
  await blind.check();
  await expect(page.locator("main")).not.toContainText("Priya");
  expect((await saved(page)).roles["ro-1"].decisions["C-01"].reason).toBe(words);
  await blind.uncheck();
  await expect(page.getByRole("textbox", { name: "Reason for Priya Raghunathan" })).toHaveValue(words);
});

test("role permissions: a viewer can read but not change", async ({ page }) => {
  await signIn(page, "Riley Shah");
  await open(page, "ro-1");
  await expect(page.getByText(/You are signed in as/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Screen again|Run the screen/ })).toBeDisabled();
  await expect(page.getByRole("switch", { name: "Blind review" })).toBeDisabled();
});
