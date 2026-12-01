import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function audit(page: Page, label: string) {
  await page.waitForTimeout(600);
  await page.evaluate(axeSrc);
  const v = await page.evaluate(async () => {
    // @ts-expect-error axe is injected
    const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
    return r.violations.map((x: { id: string; nodes: { target: unknown }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" | ")}`);
  });
  expect(v, `axe ${label}`).toEqual([]);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("button, a[href], input:not([type=hidden]), select, textarea, summary, [role=switch], [role=radio]")]
    .filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== "hidden" && !e.classList.contains("sr-only") && (r.height < 43.5 || r.width < 43.5) && e.getAttribute("type") !== "checkbox" && !(e as HTMLAnchorElement).closest(".sr-only"); })
    .map((e) => `${e.tagName}.${e.id || e.textContent?.slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(small, `touch targets ${label}`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), `horizontal scroll ${label}`).toBe(false);
}

for (const scheme of ["light", "dark"] as const)
  for (const width of [360, 1280]) {
    test(`axe + 44px targets: ${scheme} ${width}px`, async ({ page, browserName }) => {
      test.setTimeout(120_000);
      test.skip(browserName !== "chromium", "axe-core is audited in Chromium only");
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await audit(page, "empty+onboarding");
      await page.getByRole("button", { name: "Screen the sample candidates" }).click();
      await expect(page.getByRole("article").first()).toBeVisible();
      await page.getByText(/Evidence by requirement/).first().click();
      await page.getByRole("button", { name: /^Shortlist:/ }).first().click();
      await audit(page, "results+evidence+decision");
      await page.getByRole("switch").click();
      await audit(page, "blind off");
      await page.getByRole("radio", { name: /own key/i }).click();
      await audit(page, "byok");
    });
  }
