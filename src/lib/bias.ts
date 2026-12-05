import type { WordRule } from "./types";
/** `fix` may depend on the sentence around the phrase; an empty result means there is no safe one-click rewrite, only advice. */
export type BiasRule = { id: string; /** A phrase the rule catches, shown in the list of built-in checks. */ eg?: string; re: RegExp; category: string; why: string; fix: string | ((phrase: string, before: string, after: string) => string) };
export type BiasFlag = { ruleId: string; phrase: string; category: string; why: string; fix: string; index: number };

/** A noun phrase can only be swapped where nothing that depends on it follows ("digital native culture" cannot). */
const ENDS = /^\s*($|[.,;:!?)\n]|(who|and|or|to|with|is|are|matters)\b)/i;
const person = (one: string, many: string) => (phrase: string, _: string, after: string) => (!ENDS.test(after) ? "" : /s$/i.test(phrase) ? many : /^an? /i.test(phrase) ? one : "");
const AFTER_BE = /\b(be|is|are)\s+$/i;
const someone = person("someone fluent in English", "people fluent in English");

export const RULES: BiasRule[] = [
  { id: "young", eg: "young, energetic", re: /\byoung(?:(?:,\s*|\s+and\s+)(?:energetic|dynamic))?\b/i, category: "Age", why: "Describes the team by age; discourages older applicants.", fix: "collaborative" },
  { id: "energetic", eg: "high-energy", re: /\b(energetic|high[- ]energy)\b/i, category: "Age", why: "Energy is often read as a proxy for youth.", fix: "motivated" },
  { id: "digital-native", eg: "digital native", re: /\b(a )?digital natives?\b/i, category: "Age", why: "Implies a birth-year cohort. State the tool skills you need.", fix: person("someone comfortable with modern data tools", "people comfortable with modern data tools") },
  { id: "recent-grad", eg: "recent graduate", re: /\b(a )?(recent|new|fresh)\s+graduates?\b/i, category: "Age", why: "Excludes experienced applicants and tracks age.", fix: person("someone at any career stage", "people at any career stage") },
  { id: "culture-fit", eg: "culture fit", re: /\b(a )?((great|good|strong) )?culture[- ]fit\b/i, category: "Similarity bias", why: "Vague and tends to favour people like the current team.", fix: (p, _, after) => (!ENDS.test(after) ? "" : /^a /i.test(p) ? "a strong match with our stated team values" : "alignment with our stated team values") },
  { id: "rockstar", eg: "rockstar, ninja, guru", re: /\b(rock\s?star|ninja|guru)\b/i, category: "Gender-coded", why: "Masculine-coded wording lowers applications from women. Name the skill or role you mean.", fix: "" },
  { id: "native-speaker", eg: "native English speaker", re: /\b(a )?native (english )?speakers?\b/i, category: "National origin", why: "Asks for origin, not skill. State the language level needed.", fix: (p, before, after) => (AFTER_BE.test(before) && ENDS.test(after) && !/s$/i.test(p) ? "fluent in English" : someone(p, before, after)) },
  { id: "photo", eg: "attach a photo", re: /\b(include|attach|send)\b[^.]{0,20}\b(photo|photograph|headshot)\b/i, category: "Appearance", why: "A photo adds no job-relevant signal.", fix: "" },
  { id: "family", eg: "no young children", re: /\b(single|unmarried|no (young )?children|without family commitments)\b/i, category: "Family status", why: "Family status must not be a criterion.", fix: "" },
  { id: "physical", eg: "able-bodied", re: /\b(able-bodied|physically fit|healthy and fit)\b/i, category: "Disability", why: "Only list physical demands that are essential to the role.", fix: (_, before, after) => (/\b(be|is|are|and)\s+$/i.test(before) && /^\s*($|[.,;:!?)\n])/.test(after) ? "able to perform the essential duties listed" : "") },
  { id: "he", eg: "he will", re: /\b(he|his|him)\b(?=[^.]{0,40}\b(will|should|must|is)\b)/i, category: "Gender-coded", why: "Gendered pronoun for the role. Rewrite the sentence with “you” or “they”, matching the verb.", fix: "" },
  { id: "max-exp", eg: "no more than 5 years", re: /\b(no more than|maximum of|max\.?)\s*\d+\s*years/i, category: "Age", why: "A cap on experience is an age proxy.", fix: "" },
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const customRules = (list: WordRule[]): BiasRule[] => list.filter((r) => r.enabled && r.phrase.trim()).map((r) => ({
  id: r.id, category: r.category.trim() || "Team rule", why: r.why.trim() || "Flagged by a rule your team added.", fix: r.fix,
  re: new RegExp(`(?<![\\p{L}\\p{N}])${esc(r.phrase.trim()).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu"),
}));

export function findBias(text: string, extra: WordRule[] = []): BiasFlag[] {
  const flags: BiasFlag[] = [];
  for (const r of [...RULES, ...customRules(extra)]) {
    for (const m of text.matchAll(new RegExp(r.re.source, r.re.unicode ? "giu" : "gi"))) {
      let phrase = m[0].trim();
      let index = m.index + m[0].indexOf(phrase);
      let fix = typeof r.fix === "string" ? r.fix : r.fix(phrase, text.slice(0, index), text.slice(index + phrase.length));
      if (fix) {
        if (/^\p{Lu}/u.test(phrase)) fix = fix[0].toUpperCase() + fix.slice(1);
        // "an energetic" must become "a motivated", so a wrong article is rewritten along with the phrase
        const art = /(?<![\p{L}])(an?)([ \t]+)$/iu.exec(text.slice(0, index));
        const want = /^[aeiou]/i.test(fix) ? "an" : "a";
        if (art && art[1].toLowerCase() !== want) {
          phrase = art[0] + phrase; index -= art[0].length;
          fix = (art[1][0] === "A" ? want[0].toUpperCase() + want.slice(1) : want) + art[2] + fix.toLowerCase();
        }
      }
      flags.push({ ruleId: r.id, phrase, category: r.category, why: r.why, fix, index });
    }
  }
  // keep one flag per overlapping span: "young, energetic" beats a lone "energetic"
  const covers = (g: BiasFlag, f: BiasFlag) => g.index <= f.index && g.index + g.phrase.length >= f.index + f.phrase.length;
  return flags.filter((f, i) => !flags.some((g, j) => j !== i && covers(g, f) && (g.phrase.length > f.phrase.length || j < i))).sort((a, b) => a.index - b.index);
}

/** Rewrites exactly the flagged occurrence. Returns the text unchanged if it has moved since the flag was shown. */
export function applyFix(text: string, f: BiasFlag): string {
  if (!f.fix || text.slice(f.index, f.index + f.phrase.length) !== f.phrase) return text;
  return text.slice(0, f.index) + f.fix + text.slice(f.index + f.phrase.length);
}
