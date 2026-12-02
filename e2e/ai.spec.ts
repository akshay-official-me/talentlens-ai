import { test, expect, type Page } from "@playwright/test";
import { IDENTITY, open, saved, signIn } from "./helpers";

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("") + "data: [DONE]\n\n";
const answer = (content: string, why = "stop") => sse({ choices: [{ delta: { content } }] }, { choices: [{ delta: {}, finish_reason: why }] });
const reply = { body: answer(JSON.stringify({ items: [] })), contentType: "text/event-stream" };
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

test("a reply cut off part way is not saved", async ({ page }) => {
  await page.route("https://api.openai.com/**", (route) => route.fulfill({ body: answer('{"items":[]}', "length"), contentType: "text/event-stream", headers: { "access-control-allow-origin": "*" } }));
  await signIn(page);
  await open(page, "ro-1");
  const before = (await saved(page)).roles["ro-1"].run;
  await useKey(page);
  await page.getByRole("button", { name: "Screen again" }).click();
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
  await page.getByRole("button", { name: "Screen again" }).click();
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

test("the exact text for the provider can be read before it is sent, and matches the request", async ({ page }) => {
  const sent: { messages: { content: string }[] }[] = [];
  await page.route("https://api.openai.com/**", async (route) => { sent.push(route.request().postDataJSON()); await route.fulfill({ ...reply, headers: { "access-control-allow-origin": "*" } }); });
  await signIn(page);
  await open(page, "ro-1");
  await expect(page.getByText("Redaction is pattern-based, not exhaustive.").first()).toBeVisible();
  await useKey(page);
  const name = "Exact text sent to your model for Candidate C-01";
  await page.getByText(name, { exact: true }).click();
  const shown = (await page.getByRole("region", { name }).textContent())!;
  expect(sent.length).toBe(0);
  expect(shown).not.toMatch(IDENTITY);
  await page.getByRole("button", { name: "Screen again" }).click();
  await expect(page.getByText(/Screened with your AI model/)).toBeVisible();
  const exact = sent.map((b) => `Instructions:\n${b.messages[0].content}\n\nMessage:\n${b.messages[1].content}`);
  expect(exact).toContain(shown);
});
