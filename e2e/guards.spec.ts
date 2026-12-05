import { test, expect } from "@playwright/test";
import { KEY, open, problems, saved, signIn } from "./helpers";

test("many fresh loads of the landing page: no hydration error", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  for (let i = 0; i < 20; i++) {
    const ctx = await browser.newContext({ baseURL, colorScheme: i % 2 ? "dark" : "light" });
    const page = await ctx.newPage();
    const bad = problems(page);
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(250);
    expect(bad, `load ${i}`).toEqual([]);
    await ctx.close();
  }
});

const PAGES = ["/app/", "/app/role/?id=ro-2&tab=shortlist", "/app/role/?id=ro-1", "/app/roles/", "/app/role/?id=ro-1&tab=compare", "/app/role/?id=ro-1&tab=fairness", "/app/role/?id=ro-1&tab=job",
  "/app/new/", "/app/talent/", "/app/queue/", "/app/language/", "/app/analytics/", "/app/activity/", "/app/team/", "/app/integrations/", "/app/billing/", "/app/settings/"];
const JUNK: [string, unknown][] = [["number", 7e99], ["text", "x"], ["null", null], ["object", {}], ["list", [1, null]]];

for (const [name, junk] of JUNK)
  test(`damaged saved data (fields set to ${name}) never shows an error screen or an unearned sign-off`, async ({ page }) => {
    test.setTimeout(240_000);
    await signIn(page);
    const bad = problems(page);
    const good = await saved(page);
    // Replace every leaf, keeping ids so records survive far enough to be rendered.
    const wreck = (v: unknown, depth: number): unknown => depth > 5 ? junk : Array.isArray(v) ? v.map((x) => wreck(x, depth + 1))
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "v" || k === "me" || k === "id" ? x : wreck(x, depth + 1)])) : junk;
    const ro = good.roles["ro-2"];
    const variants = [wreck(good, 0), { ...good, roles: junk }, { ...good, order: junk, audit: junk, notices: junk, draft: junk, candDraft: junk },
      { ...good, rules: junk, members: junk, settings: junk, people: junk, peopleOrder: junk, apiKeys: junk, integrations: junk, onboarding: junk },
      { ...good, roles: { ...good.roles, "ro-2": { ...ro, run: junk, decisions: junk, overrides: junk, notes: junk, reqs: junk } } },
      { ...good, roles: { ...good.roles, "ro-2": { ...ro, signoff: junk, title: junk, createdAt: junk } } }];
    for (const [i, state] of variants.entries()) {
      for (const url of i && i < 4 ? PAGES.slice(0, 3) : i ? PAGES.slice(0, 2) : PAGES) {
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(state)]);
        await page.goto(url);
        await expect(page.locator("h1:visible, h2:visible").first(), `variant ${i} ${url}`).toBeVisible();
        await expect(page.getByText(/could not be shown|Something went wrong/i), `variant ${i} ${url}`).toHaveCount(0);
        if (i >= 4 && url.includes("ro-2")) await expect(page.getByText("Signed off", { exact: true }), `variant ${i}`).toHaveCount(0);
      }
    }
    expect(bad).toEqual([]);
  });

test("hand-written text survives leaving and reloading, and over-long text is refused whole", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  const box = page.getByRole("textbox", { name: "Job ad" });
  await box.fill("My own job ad words that must not be lost.");
  await page.getByRole("button", { name: "Fill with a sample" }).click();
  await expect(page.getByRole("dialog")).toContainText("Replace your draft");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(box).toHaveValue(/My own job ad/);
  await box.fill("x".repeat(12_001));
  await expect(page.getByRole("alert").filter({ hasText: /12,000/ })).toBeVisible();
  await expect(box).toHaveValue(/My own job ad/);

  await page.goto("/app/language/");
  await page.getByRole("textbox", { name: "Word or phrase" }).fill("Half written rule");
  await page.goto("/app/queue/");
  await page.goBack();
  await expect(page.getByRole("textbox", { name: "Word or phrase" })).toHaveValue("Half written rule");

  await page.goto("/app/talent/");
  const reveal = async () => { await page.getByLabel("More actions for Candidate C-01").click(); await page.getByRole("button", { name: "Reveal and edit Candidate C-01" }).click(); };
  await reveal();
  const resume = page.getByRole("dialog").getByRole("textbox", { name: "Resume" });
  const text = await resume.inputValue();
  await resume.fill(`${text}\nUnsaved extra line.`);
  await page.reload();
  await reveal();
  await expect(resume).toHaveValue(/Unsaved extra line/);

  await open(page, "ro-1");
  await page.getByRole("button", { name: /^Review Candidate C-02/ }).click();
  await page.getByRole("textbox", { name: "Reason for Candidate C-02" }).fill("Typed and left at once");
  await page.reload();
  await page.getByRole("button", { name: /^Review Candidate C-02/ }).click();
  await expect(page.getByRole("textbox", { name: "Reason for Candidate C-02" })).toHaveValue("Typed and left at once");
});

test("settings are kept on reload and on Back", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  await page.getByRole("link", { name: "Settings" }).first().click();
  const name = page.getByRole("textbox", { name: "Workspace name" });
  await name.fill("Renamed desk");
  await page.goBack();
  await page.goForward();
  await expect(name).toHaveValue("Renamed desk");
  await name.fill("Renamed again");
  await page.reload();
  await expect(name).toHaveValue("Renamed again");
});

test("undo takes back one change only, and a decision with its reason intact", async ({ page }) => {
  await signIn(page);
  await open(page, "ro-1");
  await page.getByRole("button", { name: /^Review Candidate C-02/ }).click();
  await page.getByRole("button", { name: "Hold", exact: true }).click();
  await page.getByRole("textbox", { name: "Reason for Candidate C-02" }).fill("Written after the click");
  await page.getByRole("button", { name: "Undo" }).click();
  const d = (await saved(page)).roles["ro-1"].decisions["C-02"];
  expect(d.status).toBe("undecided");
  expect(d.reason).toBe("Written after the click");
});

test("a sign-off is withdrawn by an edit, reopen asks first, and a restored role is not signed", async ({ page }) => {
  await signIn(page);
  await open(page, "ro-2", "shortlist");
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("dialog")).toContainText("exports close");
  await page.getByRole("button", { name: "Cancel" }).click();
  expect((await saved(page)).roles["ro-2"].signoff).toBeTruthy();
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  expect((await saved(page)).roles["ro-2"].signoff).toBeFalsy();
  await expect(page.getByRole("button", { name: "Shortlist CSV" })).toHaveCount(0);
});

test("reset asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/settings/");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await expect(page.getByRole("dialog")).toContainText("cannot be undone");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await saved(page)).me).toBeTruthy();
});

test("printing from the dark theme gives the whole signed report in dark text on white; unsigned prints a refusal", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signIn(page);
  await open(page, "ro-2", "shortlist");
  await page.emulateMedia({ colorScheme: "dark", media: "print" });
  const report = page.getByTestId("print-report");
  await expect(report).toBeVisible();
  await expect(report).toContainText("Signed off by Morgan Reyes");
  const look = await report.evaluate((e) => {
    const lum = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return c.startsWith("lab") || c.startsWith("oklab") || c.startsWith("oklch") ? m[0] / (m[0] > 1 ? 100 : 1) : (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
    return { text: lum(getComputedStyle(e).color), page: lum(getComputedStyle(document.body).backgroundColor), clipped: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 };
  });
  expect(look.text).toBeLessThan(0.35);
  expect(look.page).toBeGreaterThan(0.85);
  expect(look.clipped).toBe(false);
  await expect(page.getByRole("button", { name: "Shortlist CSV" })).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await open(page, "ro-1", "shortlist");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("print-report")).toContainText("not signed off");
});

test("the app's own fonts load and are used", async ({ page }) => {
  await page.goto("/");
  const used = await page.evaluate(async () => { await document.fonts.ready; return { body: getComputedStyle(document.body).fontFamily, title: getComputedStyle(document.querySelector("h1")!).fontFamily }; });
  expect(used.body).toContain("Archivo");
  expect(used.title).toContain("Archivo");
});
