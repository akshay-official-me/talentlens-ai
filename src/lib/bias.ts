export type BiasRule = { id: string; re: RegExp; category: string; why: string; fix: string };
export type BiasFlag = { ruleId: string; phrase: string; category: string; why: string; fix: string; index: number };

export const RULES: BiasRule[] = [
  { id: "young", re: /\byoung(,\s*|\s+and\s+)?(energetic|dynamic)?/i, category: "Age", why: "Describes the team by age; discourages older applicants.", fix: "collaborative" },
  { id: "energetic", re: /\b(energetic|high[- ]energy)\b/i, category: "Age", why: "Energy is often read as a proxy for youth.", fix: "motivated" },
  { id: "digital-native", re: /\b(a )?digital natives?\b/i, category: "Age", why: "Implies a birth-year cohort. State the tool skills you need.", fix: "someone comfortable with modern data tools" },
  { id: "recent-grad", re: /\b(a )?(recent|new|fresh)\s+graduates?\b/i, category: "Age", why: "Excludes experienced applicants and tracks age.", fix: "someone at any career stage" },
  { id: "culture-fit", re: /\b(a (great|good|strong) )?culture[- ]fit\b/i, category: "Similarity bias", why: "Vague and tends to favour people like the current team.", fix: "a strong match with our stated team values" },
  { id: "rockstar", re: /\b(rock\s?star|ninja|guru)\b/i, category: "Gender-coded", why: "Masculine-coded wording lowers applications from women.", fix: "skilled" },
  { id: "native-speaker", re: /\b(a )?native (english )?speakers?\b/i, category: "National origin", why: "Asks for origin, not skill. State the language level needed.", fix: "fluent in English" },
  { id: "photo", re: /\b(include|attach|send)\b[^.]{0,20}\b(photo|photograph|headshot)\b/i, category: "Appearance", why: "A photo adds no job-relevant signal.", fix: "" },
  { id: "family", re: /\b(single|unmarried|no (young )?children|without family commitments)\b/i, category: "Family status", why: "Family status must not be a criterion.", fix: "" },
  { id: "physical", re: /\b(able-bodied|physically fit|healthy and fit)\b/i, category: "Disability", why: "Only list physical demands that are essential to the role.", fix: "able to perform the essential duties listed" },
  { id: "he", re: /\b(he|his|him)\b(?=[^.]{0,40}\b(will|should|must|is)\b)/i, category: "Gender-coded", why: "Gendered pronoun for the role.", fix: "they" },
  { id: "max-exp", re: /\b(no more than|maximum of|max\.?)\s*\d+\s*years/i, category: "Age", why: "A cap on experience is an age proxy.", fix: "" },
];

export function findBias(text: string): BiasFlag[] {
  const flags: BiasFlag[] = [];
  for (const r of RULES) {
    for (const m of text.matchAll(new RegExp(r.re.source, "gi"))) flags.push({ ruleId: r.id, phrase: m[0].trim(), category: r.category, why: r.why, fix: r.fix, index: m.index ?? 0 });
  }
  // keep one flag per overlapping span: "young, energetic" beats a lone "energetic"
  return flags.filter((f, i) => !flags.some((g, j) => j !== i && g.index <= f.index && g.index + g.phrase.length >= f.index + f.phrase.length && g.phrase.length > f.phrase.length)).sort((a, b) => a.index - b.index);
}

export function applyFix(text: string, f: BiasFlag): string {
  const i = text.toLowerCase().indexOf(f.phrase.toLowerCase());
  if (i < 0) return text;
  return (text.slice(0, i) + f.fix + text.slice(i + f.phrase.length)).replace(/[ \t]{2,}/g, " ").replace(/ ([.,;])/g, "$1");
}
