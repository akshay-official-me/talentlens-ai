import { expect, test } from "@playwright/test";
import { problems, signIn } from "./helpers";

test("QA 4: Clear draft can be undone", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByLabel("Role title").fill("Night shift planner");
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear draft" }).click();
  await expect(page.getByLabel("Role title")).toHaveValue("");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Role title")).toHaveValue("Night shift planner");
});

test("QA 6: an upload asks before replacing typed resume text", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/talent/");
  await page.getByRole("button", { name: "Add resume" }).click();
  const box = page.getByRole("textbox", { name: "Resume text" });
  const file = { name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from("From the file") };
  await box.fill("Typed by hand");
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(box).toHaveValue("Typed by hand");
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole("dialog").getByRole("button", { name: "Replace text" }).click();
  await expect(box).toHaveValue("From the file");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toHaveValue("Typed by hand");
});

test("QA 8: full storage is said out loud, with a backup to download", async ({ page }) => {
  const errors = problems(page);
  await signIn(page);
  await page.goto("/app/settings/");
  await expect(page.getByText("Saved as you type.")).toBeVisible();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.getByLabel("Workspace name").fill("Unsaved Co");
  await expect(page.getByRole("alert").filter({ hasText: "Not saved in this browser" })).toBeVisible();
  await expect(page.getByText("Saved as you type.")).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("alert").getByRole("button", { name: "Download backup" }).click()]);
  expect(file.suggestedFilename()).toBe("talentlens-backup.json");
  expect(errors).toEqual([]);
});
