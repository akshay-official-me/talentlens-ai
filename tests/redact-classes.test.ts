import { describe, expect, it } from "vitest";
import { redact } from "../src/lib/redact";
import { buildMessages, guideMessages } from "../src/lib/live";
import { screenHeuristic } from "../src/lib/score";
import { SAMPLE_CANDIDATES, WAREHOUSE_CANDIDATES } from "../src/lib/sample";
import * as Samples from "../src/lib/sample";
import type { Req } from "../src/lib/types";

const reqs: Req[] = [{ id: "r1", label: "SQL", kind: "must", keywords: ["sql"] }, { id: "r2", label: "Excel", kind: "must", keywords: ["excel"] }];
const sent = (text: string, name: string) => buildMessages("Analyst role", reqs, { name, text })[1].content.split("Resume:").pop()!;
const wrap = (line: string) => `Summary\n${line}\nWrote SQL reports every week.`;

/** [line, fragments that must not survive, candidate name] */
const LEAKS: [string, string[], string?][] = [
  // photo fields and attachments
  ["Photo: attached (headshot.jpg)", ["headshot", "attached"]],
  ["Photo attached", ["photo attached"]],
  ["Photograph available on request", ["available"]],
  ["[photo]", ["[photo]"]],
  ["headshot.jpg", ["headshot.jpg"]],
  ["Leeds | Photo | Analyst", ["| photo |"]],
  ["See zq_headshot_2024.PNG for reference", ["zq_headshot"]],
  // phone labels and symbols
  ["📞 555-0134", ["0134"]],
  ["📞 555 0134", ["0134"]],
  ["☎️ 555 0134", ["0134"]],
  ["Contact: 555 0134", ["0134"]],
  ["CONTACT NO. 555.0134", ["0134"]],
  // domains in any case, common European endings
  ["SUNNY.COM", ["sunny"]],
  ["Sunny.Dev", ["sunny"]],
  ["sunny.nl", ["sunny"]],
  ["sunny.fr/work", ["sunny"]],
  ["SUNNY.PL", ["sunny"]],
  // handle labels
  ["Skype ID: sunflower.92", ["sunflower"]],
  ["WeChat: sunflower92", ["sunflower"]],
  ["X: @sunflower92", ["sunflower"]],
  ["X: sunflower92", ["sunflower"]],
  ["Discord - sunflower#9213", ["sunflower"]],
  ["Leeds | SKYPE: sunflower92", ["sunflower"]],
  // age and birth
  ["Birth year: 1990", ["1990"]],
  ["Birth year 1990", ["1990"]],
  ["YOB: 1990", ["1990"]],
  ["Year of birth - 1990", ["1990"]],
  ["Analyst (b. 1990)", ["1990"]],
  ["I am 34.", ["34"]],
  ["I'm 34 years old", ["34"]],
  ["34 years of age", ["34"]],
  ["Geburtsdatum: 12.03.1990", ["1990", "12.03"]],
  ["Place of birth: Uppsala", ["uppsala"]],
  // nationality, gender, marital status
  ["Citizenship: British", ["british"]],
  ["CITIZENSHIP | British", ["british"]],
  ["Female, married, British citizen", ["female", "married", "british"]],
  ["Female / Married", ["female", "married"]],
  ["Leeds, Female, Married", ["female", "married"]],
  ["**Gender**: Female", ["female"]],
  ["__Nationality__: Swedish", ["swedish"]],
  ["Female", ["female"]],
  ["Swedish national", ["swedish"]],
  ["Gender**: Female", ["female"]],
  ["He/Him", ["he/him"]],
  ["Leeds | she / her", ["she / her"]],
  // names
  ["Robert Smith (Bobby)\nBobby ran the desk", ["bobby", "robert", "smith"], "Robert Smith"],
  ["Goes by Pia\nPia ran the desk", ["pia"], "Priya Raghunathan"],
  ["Nickname: Pia", ["pia"], "Priya Raghunathan"],
  ["Signed: P.R.", ["p.r."], "Priya Raghunathan"],
];
describe("QA re-test: leaks stay out of the screen and the AI request", () => {
  for (const [line, bits, name = "Zed Quill"] of LEAKS) it(line, () => {
    const text = line.includes("\n") ? `${line}\nWrote SQL reports every week.` : wrap(line);
    for (const out of [redact(text, name), sent(text, name)]) for (const b of bits) expect(out.toLowerCase(), out).not.toContain(b.toLowerCase());
    expect(redact(text, name)).toContain("Wrote SQL reports every week.");
    expect(redact(redact(text, name), name)).toBe(redact(text, name));
  });
});

const KEPT = [
  "Wrote SQL reports and Excel dashboards for 5 years for a photo sharing app",
  "Built a photo upload service with SQL",
  "Photographer for the staff magazine, edited every photo in Lightroom",
  "Ran a headshot photography studio and its Excel bookings",
  "Photo editing, SQL, Excel",
  "Skills: SQL | Photo editing | Excel",
  "Migrated 100 000 000 rows to a new warehouse",
  "Administered SQL Server 2012/2014/2016/2019",
  "Integrated the booking.com and monday.com feeds",
  "Built SQL reports for a school district 2019 - 2022",
  "Data Analyst, Degree Analytics, 2019 - 2022",
  "Teaching assistant at a university 2018 - 2019",
  "Wrote services in ASP.NET, VB.NET and System.IO",
  "Surveyed male, female and non-binary riders",
  "I am 100% focused on delivery",
  "I am 24/7 on call during peak",
  "Led UX: research, wireframes and testing",
  "The product goes by Atlas internally",
  "Cut contact: handling time by 12 percent",
  "Managed citizenship application workflows",
  "Phase X: rollout to 4 depots",
  "Picture: a photo-sharing app built with Node.js and Postgres",
  "Photo: editing, retouching and studio lighting for retail catalogues",
  "Closed 2 000 tickets and improved NPS from 31 to 54 (2021/2022)",
  "Grew male and female participation, single-handed",
];
describe("QA re-test: ordinary work text is left alone", () => {
  for (const line of KEPT) it(line, () => expect(redact(`Summary\n${line}`, "Zed Quill")).toBe(`Summary\n${line}`));
  it("a photo product scores the same as any other product", () => {
    const score = (w: string) => screenHeuristic(redact(`Wrote SQL reports and Excel dashboards for 5 years for a ${w} sharing app`, "Zed Quill"), reqs).map((i) => i.verdict);
    expect(score("photo")).toEqual(["met", "met"]);
    expect(score("photo")).toEqual(score("media"));
  });
  it("only the file is removed from a sentence that names an image", () => {
    expect(redact("Cleaned headshot.jpg uploads with SQL", "Zed Quill")).toBe("Cleaned [photo removed] uploads with SQL");
  });
});

const ALL = [...SAMPLE_CANDIDATES, ...WAREHOUSE_CANDIDATES, ...((Samples as Record<string, unknown>).SUPPORT_CANDIDATES as typeof SAMPLE_CANDIDATES ?? [])];
describe("every sample resume", () => {
  for (const c of ALL) it(c.id, () => {
    const out = redact(c.text, c.name);
    for (const part of c.name.split(/[\s-]+/)) expect(out.toLowerCase()).not.toContain(part.toLowerCase());
    expect(out).not.toMatch(/@|example\.test|\b0\d{3} \d{3}|headshot|portrait|date of birth|\bage:/i);
    // no line of work evidence disappears
    const bullets = c.text.split("\n").filter((l) => /^\s*[-•]/.test(l));
    for (const l of bullets) expect(out, l).toContain((/university|college|diploma/i.test(l) ? l.replace(/\b(19|20)\d\d\b/g, "[year]") : l).replace(/[–—]/g, "-"));
    expect(redact(out, c.name)).toBe(out);
  });
});

it("the interview request is redacted too", () => {
  const c = { name: "Robert Smith", text: "Robert Smith (Bobby)\n📞 555-0134\nWrote SQL" };
  const msg = guideMessages(reqs, [{ reqId: "r1", verdict: "partial", quote: "Bobby wrote SQL, SUNNY.COM", why: "", by: "llm" }], c)[1].content;
  expect(msg).not.toMatch(/bobby|sunny/i);
});

/** QA third round, must-fix 1-3: [line, fragments that must not survive] */
const QA3_LEAKS: [string, string[]][] = [
  ["WhatsApp: 07700 900 123", ["07700", "900", "123"]],
  ["Phone / WhatsApp: 0412 345 678", ["0412", "345", "678"]],
  ["WhatsApp: 555 0134", ["555", "0134"]],
  ["Signal ID: 555 0134", ["555", "0134"]],
  ["Telegram: 070 123 45 67", ["070", "123", "45 67"]],
  ["LinkedIn profile: sunflower92", ["sunflower"]],
  ["GitHub username: sunflower", ["sunflower"]],
  ["LinkedIn URL: in/sunflower-q", ["sunflower"]],
  ["Skype name: sunflower.q", ["sunflower"]],
  ["Linked In: sunflower", ["sunflower"]],
  ["GitHub: sunflower | Leeds", ["sunflower"]],
  ["Current address: 14 Rue Victor Hugo, Lyon", ["victor", "lyon"]],
  ["Residential address: 14 Rue Victor Hugo, Lyon", ["victor", "lyon"]],
  ["Permanent address: 14 Rue Victor Hugo, Lyon", ["victor", "lyon"]],
  ["Mailing address: 14 Rue Victor Hugo, Lyon", ["victor", "lyon"]],
  ["Nationality/Citizenship: British", ["british"]],
  ["Gender/Pronouns: she/her", ["she/her"]],
  ["Date of Birth (DD/MM/YYYY): 12/03/1990", ["1990", "12/03"]],
  ["Gender identity: Woman", ["woman"]],
  ["Sexual orientation: Bisexual", ["bisexual"]],
  ["Birth Date 12/03/1990", ["1990", "12/03"]],
  ["Nationality (dual): British and Irish", ["british", "irish"]],
  ["Cell #: 555 0134", ["0134"]],
  ["Phone (mobile): 555 0134", ["0134"]],
  ["Contact details: 555 0134", ["0134"]],
  ["Mobile\t555 0134", ["0134"]],
  ["Nationality    British", ["british"]],
  ["Gender    Female", ["female"]],
  ["Gender\tFemale", ["female"]],
  ["Gender    Female    Nationality    British", ["female", "british"]],
  ["My date of birth is 12 March 1990", ["1990", "march"]],
  ["DOB 12.03.90", ["12.03"]],
  ["Born on 12th March 1990 in Leeds", ["1990", "march"]],
  ["born in Leeds, 1990", ["1990"]],
  ["Born 1990", ["1990"]],
  ["Zed Quill (known as Sunflower)", ["sunflower"]],
  ["I am Zed Quill. Call me Sunflower.", ["sunflower"]],
  ["sunflower @ gmail.com", ["sunflower", "gmail"]],
  ["Sunflower @ gmail.com", ["gmail"]],
  ["sun.flower @ acme.com", ["flower", "acme"]],
  ["Born in New York, 1990", ["1990"]],
  ["Born in Hong Kong in 1990", ["1990"]],
  ["Born in the UK in 1990", ["1990"]],
  ["Born in Leeds, England, 1990", ["1990"]],
  ["Born in Los Angeles on 12 March 1990", ["1990", "march"]],
  ["Born in St. Louis, 1990", ["1990"]],
  ["BORN 12 MARCH 1990", ["1990", "march"]],
  ["date of birth 12 03 1990", ["1990", "12 03"]],
  ["DOB 12 03 1990", ["1990", "12 03"]],
];
const QA3_KEPT = [
  "Validated date of birth fields in SQL and Excel for 5 years",
  "Cleaned DOB records in SQL and Excel",
  "The reporting team was born in the cloud migration",
  "Ran GitHub/GitLab pipelines",
  "Planned LinkedIn/Facebook ad campaigns",
  "Portfolio: 40 enterprise accounts",
  "Portfolio - risk management",
  "Facebook - Ads Manager",
  "LinkedIn: grew followers by 40% in a year",
  "Moved the warehouse (known as Snowflake) and tuned Snowflake costs",
  "Owned the billing tool. Known as Atlas internally, it ran on SQL",
  "Data Engineer @ Booking.com",
  "Product Designer @ Monday.com",
  "Race    conditions fixed across the payment service in Go",
];
describe("account labels leave doubtful text for the reviewer", () => {
  it.each(["GitHub - Actions", "Twitter: API"])("keeps %s", (line) => expect(sent(wrap(line), "Zed Quill")).toContain(line));
});

describe("QA third round: leaks stay out", () => {
  for (const [line, bits] of QA3_LEAKS) it(line, () => {
    for (const out of [redact(wrap(line), "Zed Quill"), sent(wrap(line), "Zed Quill")]) for (const b of bits) expect(out.toLowerCase(), out).not.toContain(b.toLowerCase());
    expect(redact(wrap(line), "Zed Quill")).toContain("Wrote SQL reports every week.");
    expect(redact(redact(wrap(line), "Zed Quill"), "Zed Quill")).toBe(redact(wrap(line), "Zed Quill"));
  });
});
describe("QA third round: work text is never erased", () => {
  for (const line of QA3_KEPT) it(line, () => {
    expect(redact(`Summary\n${line}`, "Zed Quill")).toBe(`Summary\n${line}`);
    expect(sent(`Summary\n${line}`, "Zed Quill")).toContain(line);
  });
});
