import { describe, expect, it } from "vitest";
import { headerName, redact, redactNames } from "../src/lib/redact";

const gone = (out: string, ...bits: string[]) => { for (const b of bits) expect(out.toLowerCase(), `${b} left in: ${out}`).not.toContain(b.toLowerCase()); };

describe("no name or contact fragment survives", () => {
  it("handles accents, with and without them", () => {
    const out = redact("Zoë Łukasiewicz\nZoe Lukasiewicz led the team. ZOË again. lukasiewicz_cv", "Zoë Łukasiewicz");
    gone(out, "zoë", "zoe", "łukasiewicz", "lukasiewicz");
  });
  it("handles decomposed accents and invisible characters", () => {
    gone(redact("Renée Dupont\nRenée Du­pont wrote it", "Renée Dupont"), "ren", "dupont");
  });
  it("handles hyphens, apostrophes and short names", () => {
    const out = redact("Bo O'Neil-Li\nBo shipped it. Neil agreed. Li too. O'Neil-Li. Boston office.", "Bo O'Neil-Li");
    gone(out, "bo shipped", "neil", " li ", "o'neil");
    expect(out).toContain("Boston office");
  });
  it("removes run-together forms in handles and file names", () => {
    const out = redact("x\nfiles: priyaraghunathan, praghunathan_cv, raghunathanpriya, priya.raghunathan, PriyaR2024", "Priya Raghunathan");
    gone(out, "priya", "raghunathan");
  });
  it("removes emails however they are written", () => {
    const out = redact("x\nmail: j.doe+jobs@mail.example.co.uk\nalt: janedoe (at) example (dot) com\nspaced: jane @example.com\nodd: jd@localhost", "Jane Doe");
    gone(out, "jane", "doe", "@", "example", "localhost");
  });
  it("removes links, domains, handles and profile lines", () => {
    const out = redact("x\nhttps://github.com/qz77\nqz77.dev/work\nTwitter: @qz77\nLinkedIn: in-qz77\ngithub/qz77", "Quinn Zhao");
    gone(out, "qz77");
  });
  it("keeps technology names that look like domains", () => {
    expect(redact("x\nBuilt ASP.NET and Node.js services", "Jane Doe")).toContain("ASP.NET and Node.js");
  });
  it("removes phone numbers but not year ranges", () => {
    const out = redact("x\n+44 (0)20 7946 0101\n555-014-2299\nOps lead 2017 - 2020", "Jane Doe");
    gone(out, "7946", "014-2299");
    expect(out).toContain("2017 - 2020");
  });
  it("uses a fuller name from the resume header and Name lines", () => {
    const out = redact("Katherine Anne Obi\nName: Kate Obi\nKatherine, Anne and Kate", "Kate Obi");
    gone(out, "katherine", "anne", "kate", "obi");
  });
  it("drops initials beside the name", () => {
    gone(redact("x\nJ. Doe and Doe J. wrote this", "Jane Doe"), "j.");
  });
  it("removes personal detail lines", () => {
    const out = redact("x\nPronouns: she/her\nNationality: French\nDOB: 1 May 1980\n34 years old\nGender - female", "Jane Doe");
    gone(out, "she/her", "french", "1980", "34", "female");
  });
  it("gives the same answer when run twice", () => {
    const once = redact("Jane Doe\njane@x.com\nBSc, Leeds University 2010", "Jane Doe");
    expect(redact(once, "Jane Doe")).toBe(once);
  });
  it("cleans free text without deleting ordinary sentences", () => {
    const people = [{ name: "Jane Doe", text: "Jane Doe\nx" }];
    const out = redactNames("Jane showed a strong photo pipeline project; email jane@x.com", people);
    gone(out, "jane", "@");
    expect(out).toContain("strong photo pipeline project");
  });
  it("only reads a first line as a name when it looks like one", () => {
    expect(headerName("Jane Doe\nx")).toBe("Jane Doe");
    expect(headerName("Senior Data Analyst\nx")).toBe("");
    expect(headerName("Summary\nx")).toBe("");
  });
});
