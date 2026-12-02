// Loads the landing page many times in fresh dark-theme browsers and counts page errors and flips to light.
// Usage: node scripts/hydration-check.mjs <base url> [loads] [parallel]
import { chromium } from "@playwright/test";

const [base = "http://localhost:4540", loads = "100", parallel = "4"] = process.argv.slice(2);
const browser = await chromium.launch();
let started = 0, errors = 0, light = 0;
const seen = new Set();
async function worker() {
  while (started < Number(loads)) {
    started++;
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    let bad = false;
    page.on("pageerror", (e) => { bad = true; seen.add(e.message.slice(0, 90)); });
    await page.goto(`${base}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(150);
    if (bad) errors++;
    if (!(await page.evaluate(() => document.documentElement.classList.contains("dark")))) light++;
    await context.close();
  }
}
await Promise.all(Array.from({ length: Number(parallel) }, worker));
await browser.close();
console.log({ loads: Number(loads), errors, endedLight: light, seen: [...seen] });
process.exit(errors || light ? 1 : 0);
