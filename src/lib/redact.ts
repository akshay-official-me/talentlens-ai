import type { Candidate } from "./types";

const EDU = /(university|college|bsc|msc|b\.?sc|m\.?sc|b\.?a\.|m\.?a\.|b\.?eng|degree|graduat|class of|school|diploma|mba|bachelor|master)/i;
const SPECIAL: Record<string, string> = { ł: "l", ø: "o", đ: "d", ħ: "h", ß: "s", æ: "a", œ: "o", ı: "i", þ: "t", ð: "d" };

/** Lower-cased, accent-free copy of a string, with the original position of every character. */
function fold(s: string) {
  let out = "";
  const at: number[] = [];
  let i = 0;
  for (const ch of s) {
    for (const d of ch.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()) {
      const x = SPECIAL[d] ?? d;
      for (let k = 0; k < x.length; k++) { out += x[k]; at.push(i); }
    }
    i += ch.length;
  }
  at.push(s.length);
  return { out, at };
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const HEADING = /\b(resume|résumé|curriculum|vitae|summary|profile|experience|education|skills|analyst|engineer|manager|senior|junior|lead|operations|data|officer|coordinator|assistant|developer|consultant|specialist|director|head|supply|chain|customer|support|warehouse|logistics|sales|objective|about|contact)\b/i;
/** The first line of a resume when it reads like a person's name, otherwise "". */
export function headerName(text: string): string {
  const first = (text.split("\n").map((l) => l.trim()).find(Boolean) ?? "").normalize("NFC");
  if (first.length > 60 || HEADING.test(first)) return "";
  return /^\p{Lu}[\p{L}\p{M}'’.-]*(\s+\p{L}[\p{L}\p{M}'’.-]*){1,4}$/u.test(first) ? first : "";
}
export const nameParts = (name: string): string[] => fold(name).out.split(/[^\p{L}]+/u).filter((t) => t.length >= 2);
export const sharesName = (a: string, b: string) => { const x = new Set(nameParts(b)); return nameParts(a).some((t) => x.has(t)); };

/** Every part of the person's name (and of a name heading the resume that shares a part with it). */
function tokensFor(text: string, name: string) {
  const header = headerName(text);
  const labelled = [...text.matchAll(/^\s*(?:full |preferred |first |last )?name\s*:\s*(.+)$/gim)].map((m) => m[1]);
  const names = [name, ...(header && sharesName(header, name) ? [header] : []), ...labelled.filter((n) => sharesName(n, name))];
  const words = new Set<string>(), joined = new Set<string>();
  for (const n of names) {
    const parts = nameParts(n);
    parts.forEach((p) => words.add(p));
    const whole = fold(n).out.split(/\s+/).map((w) => w.replace(/[^\p{L}]/gu, "")).filter(Boolean);
    whole.forEach((w) => w.length >= 2 && words.add(w));
    if (whole.length > 1) {
      const f = whole[0], l = whole[whole.length - 1];
      // run-together forms such as priyaraghunathan, praghunathan, priyar or raghunathanpriya
      for (const v of [whole.join(""), f + l, l + f, f[0] + l, f + l[0], l + f[0]]) if (v.length >= 5) joined.add(v);
    }
  }
  const long = (a: string, b: string) => b.length - a.length;
  return { words: [...words].sort(long), joined: [...joined].sort(long) };
}

function replaceFolded(text: string, re: RegExp, mark: string): string {
  const f = fold(text);
  let out = "", last = 0;
  for (const m of f.out.matchAll(re)) {
    const start = f.at[m.index], end = f.at[m.index + m[0].length];
    if (start < last) continue;
    out += text.slice(last, start) + mark;
    last = end;
  }
  return out + text.slice(last);
}

const HIDDEN = /(\[(?:name|contact|photo removed|age removed|year|detail removed)\])/;
/** Applies a change to the text between earlier placeholders, so running redaction twice changes nothing. */
const outside = (text: string, f: (s: string) => string) => text.split(HIDDEN).map((p, i) => (i % 2 ? p : f(p))).join("");

/** Remove identity signals: name, contact details, links and handles, photo, age, date of birth, personal-detail lines and years
 *  on education lines. Work-history date ranges are kept (needed for experience), so not every age signal can be removed. */
const cache = new Map<string, string>();
export function redact(input: string, name: string): string {
  const key = `${name.length}:${name}${input}`;
  let v = cache.get(key);
  if (v === undefined) {
    if (cache.size >= 400) cache.delete(cache.keys().next().value!);
    cache.set(key, (v = scrub(input, name)));
  }
  return v;
}
/** Contact details first, so an address such as m.okafor@x goes whole before name parts are replaced; then every part of the name. */
function identity(input: string, source: string, name: string): string {
  let out = input.normalize("NFC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[^\s<>()[\]{},;:"|]+\s*[([{]\s*at\s*[)\]}]\s*[^\s,;|]+(\s*[([{]\s*dot\s*[)\]}]\s*[^\s,;|]+)*/gi, "[contact]")
    .replace(/[^\s<>()[\]{},;:"|]*\s?@\s?[^\s<>()[\]{},;:"|]+\.\p{L}{2,}[^\s<>()[\]{},;"|]*/gu, "[contact]")
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"|]+/gi, "[contact]")
    .replace(/(?<![\p{L}\p{N}])[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|io|me|dev|net|org|uk|ca|au|eu|info|xyz|app|site|page)\b(?:\/[^\s<>"|,;]*)?/gu, "[contact]")
    .replace(/\b(linkedin|github|gitlab|twitter|instagram|skype|telegram|portfolio|behance)\b\s*(?:[:\-–]\s*|\/)(?!\[)[^\s,;|]+/gi, "$1: [contact]")
    .replace(/[^\s,;|()]*@[^\s,;|()]*/g, "[contact]")
    .replace(/\+?\(?\d[\d \t().-]{7,}\d/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[contact]" : m));
  const t = tokensFor(source, name);
  if (t.joined.length) out = outside(out, (s) => replaceFolded(s, new RegExp(t.joined.map(esc).join("|"), "gu"), "[name]"));
  if (t.words.length) out = outside(out, (s) => replaceFolded(s, new RegExp(`(?<!\\p{L})(?:${t.words.map(esc).join("|")})(?!\\p{L})`, "gu"), "[name]"));
  return out
    .replace(/(?<!\p{L})\p{Lu}\.\s*(?=\[name\])/gu, "")
    .replace(/(\[name\])(?:\s+\p{Lu}\.(?!\p{L}))+/gu, "$1");
}
function scrub(input: string, name: string): string {
  const out = identity(input, input, name)
    .replace(/^.*\b(photo|headshot|photograph)\b.*$/gim, "[photo removed]")
    .replace(/^[ \t\-*•]*(gender|sex|pronouns?|nationality|marital status|religion|ethnicity|race)\b\s*[:\-].*$/gim, "[detail removed]")
    .replace(/\((?:she|he|they)\s*\/\s*(?:her|him|them)\)/gi, "[detail removed]")
    .replace(/\b(age|aged)\s*[:\-]?\s*\d{2}\b/gi, "[age removed]")
    .replace(/\b(date of birth|dob|born)\b\s*[:\-]?\s*[\w ,/.-]{4,24}/gi, "[age removed]")
    .replace(/\b(\d{2}|\d{1,2}\s*-?\s*year[- ]old)\b(?=\s*(years? old|y\/o))/gi, "[age removed]")
    .replace(/\b\d{2}[- ]years?[- ]old\b/gi, "[age removed]");
  return out.split("\n").map((l) => (EDU.test(l) ? l.replace(/\b(19|20)\d{2}\b/g, "[year]") : l)).join("\n");
}

/** Removes every known person's name and any contact detail from free text such as a reviewer's reason or a job title.
 *  Unlike redact() it leaves ordinary words about photos, dates or education alone. */
export const redactNames = (text: string, people: Pick<Candidate, "name" | "text">[]) => people.reduce((s, p) => identity(s, p.text, p.name), identity(text, "", ""));
export const displayName = (c: Pick<Candidate, "id" | "name">, blind: boolean) => (blind ? `Candidate ${c.id}` : c.name);
