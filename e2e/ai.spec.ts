import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { IDENTITY, open, saved, signIn } from "./helpers";

const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("") + "data: [DONE]\n\n";
const answer = (content: string, why = "stop") => sse({ choices: [{ delta: { content } }] }, { choices: [{ delta: {}, finish_reason: why }] });
const reply = { body: answer(JSON.stringify({ items: [] })), contentType: "text/event-stream" };
/** Opens the check screen and confirms it, the only way anything is sent. */
async function screenWithKey(page: Page) {
  await page.getByRole("button", { name: "Screen again" }).click();
  await page.getByRole("button", { name: "Send 8 messages to OpenAI" }).click();
}
async function record(page: Page, body = reply.body) {
  const sent: { messages: { content: string }[] }[] = [];
  await page.route("https://api.openai.com/**", async (route) => { sent.push(route.request().postDataJSON()); await route.fulfill({ ...reply, body, headers: { "access-control-allow-origin": "*" } }); });
  return sent;
}
const resumeOf = (message: string) => /Resume:\n"""\n([\s\S]*?)\n"""/.exec(message)![1];
async function useKey(page: Page) {
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key", { exact: true }).fill("sk-test-NOT-REAL-123");
}

test("what is sent to a provider carries no name or contact detail, with blind review off too", async ({ page }) => {
  const sent: string[] = [];
  await page.route("https://api.openai.com/**", async (route) => { sent.push(route.request().postData() ?? ""); await route.fulfill({ ...reply, headers: { "access-control-allow-origin": "*" } }); });
  await signIn(page);
  await open(page, "ro-1");
  await page.getByRole("switch", { name: "Blind review" }).uncheck();
  await useKey(page);
  await screenWithKey(page);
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
  await page.getByRole("button", { name: "Send 1 message to OpenAI" }).click();
  await expect.poll(() => sent.length).toBe(9);
  expect(sent[8]).not.toMatch(IDENTITY);
});

test("a failed live screen saves nothing", async ({ page }) => {
  await page.route("https://api.openai.com/**", (route) => route.fulfill({ status: 500, body: "no", headers: { "access-control-allow-origin": "*" } }));
  await signIn(page);
  await open(page, "ro-1");
  const before = (await saved(page)).roles["ro-1"].run;
  await useKey(page);
  await screenWithKey(page);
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

test("a reply cut off part way is not saved", async ({ page }) => {
  await page.route("https://api.openai.com/**", (route) => route.fulfill({ body: answer('{"items":[]}', "length"), contentType: "text/event-stream", headers: { "access-control-allow-origin": "*" } }));
  await signIn(page);
  await open(page, "ro-1");
  const before = (await saved(page)).roles["ro-1"].run;
  await useKey(page);
  await screenWithKey(page);
  await expect(page.getByRole("alert").filter({ hasText: "stopped before finishing" })).toBeVisible();
  expect((await saved(page)).roles["ro-1"].run).toEqual(before);
});

test("the reply shows as it streams in, and each result says how sure the model claimed to be", async ({ page }) => {
  // A provider stand-in that holds each reply half sent until the test lets it finish.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    const w = window as unknown as { finish: (() => void)[] };
    w.finish = [];
    window.fetch = async (input, init) => {
      if (!String(input).startsWith("https://api.openai.com/")) return real(input, init);
      const resume = /Resume:\n"""\n([\s\S]*?)\n"""/.exec(JSON.parse(String(init?.body)).messages[1].content)![1];
      const quote = resume.split("\n").find((l) => l.length > 20)!;
      const text = JSON.stringify({ items: [{ reqId: "r1", verdict: "met", quote, why: "Stated.", confidence: "medium" }, { reqId: "r2", verdict: "met", quote, why: "Stated." }] });
      const send = (c: ReadableStreamDefaultController, e: object) => c.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(e)}\n\n`));
      return new Response(new ReadableStream({ start(c) {
        send(c, { choices: [{ delta: { content: text.slice(0, 20) } }] });
        w.finish.push(() => { send(c, { choices: [{ delta: { content: text.slice(20) }, finish_reason: "stop" }] }); c.close(); });
      } }));
    };
  });
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await screenWithKey(page);
  await expect(page.getByTestId("live-text")).toHaveText('{"items":[{"reqId":"');
  await expect.poll(async () => {
    await page.evaluate(() => (window as unknown as { finish: (() => void)[] }).finish.shift()?.());
    return page.getByText(/Screened with your AI model/).count();
  }, { intervals: [50] }).toBeGreaterThan(0);
  await page.getByRole("button", { name: /^Review / }).first().click();
  await expect(page.getByText("Model’s own confidence: medium (not a measured accuracy)").first()).toBeVisible();
  await expect(page.getByText("Model gave no confidence").first()).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Review / }).first().click();
  await expect(page.getByText("Model’s own confidence: medium (not a measured accuracy)").first()).toBeVisible();
});

test("nothing is sent before the reviewer confirms, and what is sent is exactly what the box shows", async ({ page }) => {
  const sent = await record(page);
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  const panel = page.getByTestId("send-review");
  await expect(panel.getByRole("heading", { name: "Check the exact text before it is sent" })).toBeFocused();
  await expect(panel.getByText("Redaction is pattern-based, not exhaustive.")).toBeVisible();
  await panel.getByRole("button", { name: "Cancel, send nothing" }).click();
  await expect(panel).toHaveCount(0);
  expect(sent.length).toBe(0);
  await page.getByRole("button", { name: "Screen again" }).click();
  const box = panel.getByLabel("Message for Candidate C-01");
  const mine = `${await box.inputValue()}\nReviewer note: kept as typed  with two spaces.`;
  await box.fill(mine);
  const instructions = await panel.getByTestId("outgoing-instructions").textContent();
  const shown = await Promise.all((await panel.getByRole("textbox", { name: /^Message for / }).all()).map((x) => x.inputValue()));
  expect(sent.length).toBe(0);
  await panel.getByRole("button", { name: "Send 8 messages to OpenAI" }).click();
  await expect(page.getByText(/Screened with your AI model/)).toBeVisible();
  expect(sent.map((b) => b.messages[1].content).sort()).toEqual([...shown].sort());
  expect(sent.map((b) => b.messages[1].content)).toContain(mine);
  for (const b of sent) { expect(b.messages[0].content).toBe(instructions); expect(b.messages.length).toBe(2); }
});

test("an edit survives a reload, and is neither used nor lost once the job ad changes", async ({ page }) => {
  const sent = await record(page);
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  const box = page.getByLabel("Message for Candidate C-01");
  await box.fill(`${await box.inputValue()}\nMY-EDIT`);
  await expect.poll(async () => JSON.stringify((await saved(page)).outbox)).toContain("MY-EDIT");
  await page.reload();
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(box).toHaveValue(/MY-EDIT$/);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("talentlens:v2")!); s.roles["ro-1"].jobText += "\nHybrid working."; localStorage.setItem("talentlens:v2", JSON.stringify(s)); });
  await page.reload();
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(box).toHaveValue(/Hybrid working/);
  await expect(box).not.toHaveValue(/MY-EDIT/);
  await expect(page.getByLabel("Your earlier edit for Candidate C-01")).toHaveValue(/MY-EDIT$/);
  await expect(page.getByRole("button", { name: "Send 8 messages to OpenAI" })).toBeDisabled();
  expect(sent.length).toBe(0);
  await page.getByRole("button", { name: "Discard my earlier edit for Candidate C-01" }).click();
  await expect(page.getByLabel("Your earlier edit for Candidate C-01")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(page.getByLabel("Your earlier edit for Candidate C-01")).toHaveValue(/MY-EDIT$/);
  await page.getByRole("button", { name: "Use my earlier edit for Candidate C-01" }).click();
  await expect(box).toHaveValue(/MY-EDIT$/);
  await page.getByRole("button", { name: "Send 8 messages to OpenAI" }).click();
  await expect.poll(() => sent.length).toBe(8);
  expect(sent[0].messages[1].content).toMatch(/MY-EDIT$/);
});

test("a quote from edited text is shown as evidence, and survives a decision and a reload", async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (!String(input).startsWith("https://api.openai.com/")) return real(input, init);
      const resume = /Resume:\n"""\n([\s\S]*?)\n"""/.exec(JSON.parse(String(init?.body)).messages[1].content)![1];
      const quote = resume.split("\n").find((l) => l.split(" ").length > 5)!;
      const text = JSON.stringify({ items: [{ reqId: "r1", verdict: "met", quote, why: "Stated." }] });
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`);
    };
  });
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  const box = page.getByLabel("Message for Candidate C-01");
  const text = await box.inputValue();
  const line = resumeOf(text).split("\n").find((l) => l.split(" ").length > 5)!;
  const cut = line.split(" ").filter((_, i) => i !== 2).join(" ");
  await box.fill(text.replace(line, cut));
  await page.getByRole("button", { name: "Send 8 messages to OpenAI" }).click();
  await expect(page.getByText(/Screened with your AI model/)).toBeVisible();
  const first = async () => (await saved(page)).roles["ro-1"].run.items["C-01"][0];
  expect(await first()).toMatchObject({ verdict: "met", quote: cut, edited: true });
  await page.reload();
  expect(await first()).toMatchObject({ verdict: "met", quote: cut, edited: true });
  await open(page, "ro-1");
  await page.getByRole("button", { name: "Review Priya Raghunathan" }).or(page.getByRole("button", { name: "Review Candidate C-01" })).click();
  await expect(page.getByText("was edited before sending").first()).toBeVisible();
  await expect(page.getByText(cut).first()).toBeVisible();
});

test("interview questions go through the same check", async ({ page }) => {
  const sent = await record(page, answer("Q1?"));
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await page.getByRole("button", { name: /^Review / }).first().click();
  await page.getByText("Interview guide and notes").click();
  const ask = page.getByRole("button", { name: "Suggest questions with my AI key" });
  await ask.click();
  await page.getByRole("button", { name: "Cancel, send nothing" }).click();
  await expect(ask).toBeFocused();
  expect(sent.length).toBe(0);
  await ask.click();
  await expect(page.getByRole("heading", { level: 4, name: "Check the exact text before it is sent" })).toBeFocused();
  const box = page.getByRole("textbox", { name: /^Message for / });
  await box.fill("Only this goes.");
  await page.getByRole("button", { name: "Send 1 message to OpenAI" }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].messages[1].content).toBe("Only this goes.");
});

test("the check screen fits 360px and passes axe", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page);
  await open(page, "ro-1");
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
  const box = page.getByLabel("Message for Candidate C-01");
  await box.fill(`${await box.inputValue()}\n${"x".repeat(300)}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (browserName !== "chromium") return;
  await page.waitForTimeout(1200); // entrance animations must finish before colours are read
  await page.evaluate(axeSrc);
  const found = await page.evaluate(async () => {
    // @ts-expect-error axe injected
    const r = await axe.run('[data-testid="send-review"]', { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id}: ${v.nodes[0].target}`);
  });
  expect(found).toEqual([]);
});
