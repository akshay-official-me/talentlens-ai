import { describe, expect, it } from "vitest";
import { redact } from "../src/lib/redact";
import { buildMessages } from "../src/lib/live";

const sent = (text: string, name: string) => buildMessages("Analyst role", [{ id: "r1", label: "SQL", kind: "must", keywords: ["sql"] }], { name, text })[1].content;

/** [what, line in the resume, fragments that must not survive, candidate name] */
const LEAKS: [string, string, string[], string?][] = [
  ["phone with non-breaking spaces", "+44 7700 900123", ["7700", "900123"]],
  ["phone with en-dashes", "07700–900–123", ["7700", "900"]],
  ["phone with non-breaking hyphens", "07700‑900‑123", ["7700", "900"]],
  ["phone with thin spaces", "07700 900 123", ["7700", "900"]],
  ["phone with a slash", "030/1234567", ["1234567"]],
  ["seven-digit phone", "555-0134", ["0134"]],
  ["seven digits after a label", "Tel: 123 4567", ["4567"]],
  ["seven digits after Mobile", "Mobile 1234567", ["1234567"]],
  ["email in words", "sunflower92 at gmail dot com", ["sunflower92", "gmail"]],
  ["spaced email", "sunflower92 @ gmail . com", ["sunflower92", "gmail"]],
  ["full-width at sign", "sunflower92＠gmail.com", ["sunflower92", "gmail"]],
  ["D.O.B.", "D.O.B.: 12/03/1990", ["1990", "12/03"]],
  ["birth date", "Birth date: 12 March 1990", ["1990", "march"]],
  ["age with a dash", "Age – 34", ["34"]],
  ["yrs old", "34 yrs old", ["34"]],
  ["gender with a dash", "Gender – Female", ["female"]],
  ["gender with a pipe", "Gender | Female", ["female"]],
  ["gender with a tab", "Gender\tFemale", ["female"]],
  ["inline details", "Leeds | Female | Married | Nationality: Swedish", ["female", "married", "swedish"]],
  ["maiden name", "Anna Berg (née Lindqvist)\nLindqvist wrote the report", ["lindqvist", "anna", "berg"], "Anna Berg"],
  ["nickname in brackets", "Robert (Bobby) Smith\nBobby led the team", ["bobby", "robert", "smith"], "Robert Smith"],
  ["preferred name under a title line", "Curriculum Vitae\nBobby Smith\nBobby led the team", ["bobby", "smith"], "Robert Smith"],
  ["letter-spaced name", "J A N E   D O E\nAnalyst", ["j a n e", "d o e"], "Jane Doe"],
  ["CJK name with honorific", "王伟先生\nAnalyst", ["王伟"], "王伟"],
  ["UK street address", "14 Harcourt Street, Leeds LS6 2AB", ["harcourt", "ls6", "2ab"]],
  ["US address", "220 Maple Avenue, Austin, TX 78701", ["maple", "78701"]],
  ["labelled address", "Address: Flat 3, The Old Mill, York", ["old mill", "flat 3"]],
  ["Canadian postcode", "Toronto M5V 2T6", ["m5v", "2t6"]],
  [".co domain", "sunny.co", ["sunny"]],
  [".tech domain", "Site: sunny.tech", ["sunny"]],
  ["two-digit year on a degree line", "BSc Economics, Leeds University '08", ["'08", " 08"]],
  ["years on the line under the university", "University of Leeds\n2008 – 2011", ["2008", "2011"]],
  ["years under an education heading", "Education\nUniversity of Leeds\nEconomics\n\n2008 - 2011\nExperience\nAnalyst 2019 - 2022", ["2008", "2011"]],
];

describe("QA 1: identity never reaches the screen or the provider", () => {
  for (const [what, line, bits, name = "Zed Quill"] of LEAKS) it(what, () => {
    const text = `Summary\n${line}\nWrote SQL reports every week.`;
    for (const out of [redact(text, name), sent(text, name)]) for (const b of bits) expect(out.split("Resume:").pop()!.toLowerCase(), out).not.toContain(b.toLowerCase());
    expect(redact(text, name)).toContain("Wrote SQL reports every week.");
    expect(redact(redact(text, name), name)).toBe(redact(text, name));
  });
});

const KEPT = [
  "Built live dashboards with socket.io and ASP.NET",
  "Used draw.io and Node.js daily",
  "Warehouse system 2015 - 2019 (3 sites)",
  "Grew revenue 2018-2021 (35%)",
  "Grew revenue 2018–2021 (35%)",
  "Ran audits 03/2015 - 06/2019 across 4 depots",
  "Handled 500-1500 orders a day",
  "Migrated 40 Google Drive users",
  "Looked at the dot com boom in a case study",
  "Led gender pay gap reporting for 200 staff",
  "Fixed a race condition in the billing job",
  "Scrum master on the checkout team 2019 - 2022",
  "Managed 12 drivers and a 24/7 rota",
  "Cut cost per order by 18% in 2021",
  "Born-digital records migration for the archive",
];
describe("QA 2: real evidence is left alone", () => {
  for (const line of KEPT) it(line, () => {
    expect(redact(`Summary\n${line}`, "Zed Quill")).toBe(`Summary\n${line.replace(/–/g, "-")}`);
  });
});

describe("redaction stays quick on awkward input", () => {
  it("handles resume-sized runs of one thing", () => {
    const start = performance.now();
    for (const s of [" ".repeat(20000), "x".repeat(20000), "a.".repeat(10000), "1 ".repeat(10000), "Ab ".repeat(6600), "a at ".repeat(4000), "\n".repeat(20000), "- ".repeat(10000), "female, ".repeat(2500), "/ ".repeat(10000), "Photo ".repeat(3300), "photo".repeat(4000), "a-".repeat(10000), "2012/".repeat(4000), "1 000 ".repeat(3300), "( ".repeat(10000), "I am ".repeat(4000), "* ".repeat(10000)]) redact(`a${s}b`, "Priya Raghunathan");
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
