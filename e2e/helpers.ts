import { expect, type Page } from "@playwright/test";
export const KEY = "talentlens:v2";
export async function signIn(page: Page, who?: string) {
  await page.goto("/signin/");
  if (who) await page.getByRole("button", { name: new RegExp(who) }).click();
  else await page.getByRole("button", { name: "Open the one-click demo account" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Evidence matrix" })).toBeVisible();
}
export const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY);
export const open = async (page: Page, id: string, tab?: string) => {
  await page.goto(`/app/role/?id=${id}${tab ? `&tab=${tab}` : ""}`);
  await expect(page.locator("h1:visible")).toBeVisible();
};
/** Collects anything that went wrong on the page: thrown errors (React #418 included) and console errors. */
export function problems(page: Page) {
  const out: string[] = [];
  page.on("pageerror", (e) => out.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") out.push(m.text()); });
  return out;
}
/** Names and contact details of the fictional applicants on the sample analyst role. */
export const IDENTITY = /Priya|Raghunathan|example\.test|7946 0101|headshot/i;
