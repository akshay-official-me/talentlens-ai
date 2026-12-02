import { test, expect, type Page } from "@playwright/test";
import { IDENTITY, open, saved, signIn } from "./helpers";

const reply = { choices: [{ message: { content: JSON.stringify({ items: [] }) } }] };
async function useKey(page: Page) {
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key", { exact: true }).fill("sk-test-NOT-REAL-123");
}

test("what is sent to a provider carries no name or contact detail, with blind review off too", async ({ page }) => {
  const sent: string[] = [];
  await page.route("https://api.openai.com/**", async (route) => { sent.push(route.request().postData() ?? ""); await route.fulfill({ json: reply, headers: { "access-control-allow-origin": "*" } }); });
  await signIn(page);
  await open(page, "ro-1");
  await page.getByRole("switch", { name: "Blind review" }).uncheck();
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(page.getByText(/Screened with your AI model/)).toBeVisible();
  expect(sent.length).toBe(8);
  const all = sent.join("\n");
  expect(all).not.toMatch(IDENTITY);
  const people = (await saved(page)).people;
  for (const id of (await saved(page)).roles["ro-1"].applicants)
    for (const part of String(people[id].name).split(/\s+/).filter((x) => x.length > 2))
      expect(all, part).not.toMatch(new RegExp(`\\b${part}\\b`, "i"));
  await page.getByRole("button", { name: "Review Priya Raghunathan" }).click();
  await page.getByText("Interview guide and notes").click();
  await page.getByRole("button", { name: "Suggest questions with my AI key" }).click();
  await expect.poll(() => sent.length).toBe(9);
  expect(sent[8]).not.toMatch(IDENTITY);
});

test("a failed live screen saves nothing", async ({ page }) => {
  await page.route("https://api.openai.com/**", (route) => route.fulfill({ status: 500, body: "no", headers: { "access-control-allow-origin": "*" } }));
  await signIn(page);
  await open(page, "ro-1");
  const before = (await saved(page)).roles["ro-1"].run;
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "nothing was saved" })).toBeVisible();
  expect((await saved(page)).roles["ro-1"].run).toEqual(before);
});

test("the AI key is forgotten on provider switch and sign-out, and never saved", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/settings/");
  await useKey(page);
  const key = page.getByLabel("API key", { exact: true });
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("NOT-REAL");
  await page.getByLabel("Provider").selectOption("anthropic");
  await expect(key).toHaveValue("");
  await key.fill("sk-test-NOT-REAL-456");
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Open the one-click demo account" }).click();
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.getByRole("radiogroup", { name: "AI mode" })).toBeVisible();
  await expect(key).toHaveCount(0);
});
