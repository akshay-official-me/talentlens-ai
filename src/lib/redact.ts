import type { Candidate } from "./types";

/** Words that only appear for a qualification, and words that may just as well be a client, an employer or a project. */
const QUALIFICATION = /(bsc|msc|\bb\.?sc|\bm\.?sc|\bb\.a\.|\bm\.a\.|\bb\.?eng|graduat(?:ed|ion)|class of|diploma|\bph\.?d\b|\bmba\b|bachelor|\bmasters\b|\bmaster(?:['’]s)? (?:of|in|degree))/i;
const DEGREE = /\b[Dd]egree\b(?! +\p{Lu}\p{Ll})/u;
const PLACE = /(university|college|school|\bgraduate\b)/i;
const WORK = /\b(analyst|engineer|manager|developer|officer|coordinator|assistant|consultant|specialist|lead|director|intern|administrator|technician|supervisor|built|wrote|managed|led|ran|delivered|developed|worked|designed|created|supported)\b/i;
const isEducation = (l: string) => QUALIFICATION.test(l) || DEGREE.test(l) || (PLACE.test(l) && !WORK.test(l));
const SPECIAL: Record<string, string> = { ł: "l", ø: "o", đ: "d", ħ: "h", ß: "s", æ: "a", œ: "o", ı: "i", þ: "t", ð: "d" };

const ASCII = /^[\x00-\x7f]*$/;
/** Lower-cased, accent-free copy of a string, with the original position of every character. */
function fold(s: string) {
  if (ASCII.test(s)) return { out: s.toLowerCase(), at: null };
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

/** One spelling for matching: compatibility forms folded, every kind of space and dash made plain, invisible characters gone. */
const plain = (s: string) => (ASCII.test(s) ? s : s.normalize("NFKC").replace(/\p{Zs}/gu, " ").replace(/\p{Pd}|\u2212/gu, "-").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, ""));
const TITLE = /^(curriculum vitae|resume|résumé|cv)\s*:?$/i;
const NAMEISH = /^\p{Lu}[\p{L}\p{M}'’.-]*(\s+\p{L}[\p{L}\p{M}'’.-]*){1,4}$/u;
const topLines = (text: string) => plain(text).split("\n").map((l) => l.trim()).filter((l) => l && !TITLE.test(l));
const HEADING = /\b(resume|résumé|curriculum|vitae|summary|profile|experience|education|skills|analyst|engineer|manager|senior|junior|lead|operations|data|officer|coordinator|assistant|developer|consultant|specialist|director|head|supply|chain|customer|support|warehouse|logistics|sales|objective|about|contact)\b/i;
/** The first line of a resume when it reads like a person's name, otherwise "". */
export function headerName(text: string): string {
  const first = topLines(text)[0] ?? "";
  return isName(first) ? first : "";
}
const isName = (l: string) => l.length <= 60 && !HEADING.test(l) && NAMEISH.test(l);
export const nameParts = (name: string): string[] => fold(name).out.split(/[^\p{L}]+/u).filter((t) => t.length >= 2);
export const sharesName = (a: string, b: string) => { const x = new Set(nameParts(b)); return nameParts(a).some((t) => x.has(t)); };

/** Nicknames, maiden names and former names written beside the person's own name. */
function otherNames(text: string, parts: Set<string>): string[] {
  const own = (w: string) => nameParts(w).some((p) => parts.has(p));
  const word = "\\p{Lu}[\\p{L}\\p{M}'’-]+";
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(`(${word}) *[("“‘'] *(${word}) *[)"”’'] *(${word})`, "gu"))) if (own(m[1]) || own(m[3])) out.push(m[2]);
  // "Robert Smith (Bobby)" on a line of its own near the top, and "Goes by Bobby" at the start of a line or sentence
  for (const line of topLines(text).slice(0, 5)) { const m = new RegExp(`^(${word}(?: +${word})+) *[("“] *(${word}) *[)"”]$`, "u").exec(line); if (m && own(m[1]) && !HEADING.test(m[2])) out.push(m[2]); }
  for (const line of text.split("\n")) for (const m of line.matchAll(new RegExp(`(^|[|;•·.(]) *(?:(?:I )?[Gg]oes? by|[Nn]ickname *:|[Cc]all me|[Kk]nown as) +(${word})`, "gu")))
    // mid-sentence or in brackets, "known as" may be naming a product: the person's own name has to be beside it
    if (!/^[.(]/.test(m[1]) || /nickname/i.test(m[0]) || own(line.slice(0, m.index).slice(-60))) out.push(m[2]);
  for (const m of text.matchAll(new RegExp(`(?<!\\p{L})(?:[Nn][ée]e|[Mm]aiden name *:?) +(${word}(?: +${word})?)`, "gu"))) out.push(m[1]);
  for (const line of text.split("\n")) for (const m of line.matchAll(new RegExp(`(?:[Ff]ormerly|[Aa]lso known as|[Aa]\\.?k\\.?a\\.?|[Pp]referred name *:?) +(${word}(?: +${word})?)`, "gu"))) if (own(line.slice(0, m.index))) out.push(m[1]);
  return out;
}

const tokens = new Map<string, { words: string[]; joined: string[] }>();
/** The name tokens are asked for again on every pass over a resume, so they are remembered. */
function tokensFor(input: string, name: string) {
  const key = `${name.length}:${name}${input}`;
  let v = tokens.get(key);
  if (!v) {
    if (tokens.size >= 2000) tokens.delete(tokens.keys().next().value!);
    tokens.set(key, (v = findTokens(input, name)));
  }
  return v;
}
/** Every part of the person's name (and of a name heading the resume that shares a part with it). */
function findTokens(input: string, rawName: string) {
  const text = plain(input), name = plain(rawName);
  const headers = topLines(text).slice(0, 5).filter((l) => isName(l) && sharesName(l, name));
  const labelled = [...text.matchAll(/^\s*(?:full |preferred |first |last )?name\s*:\s*(.+)$/gim)].map((m) => m[1]);
  const known = [name, ...headers, ...labelled.filter((n) => sharesName(n, name))];
  const names = [...known, ...otherNames(text, new Set(known.flatMap(nameParts)))];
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
    const start = f.at ? f.at[m.index] : m.index, end = f.at ? f.at[m.index + m[0].length] : m.index + m[0].length;
    if (start < last) continue;
    out += text.slice(last, start) + mark;
    last = end;
  }
  return out + text.slice(last);
}

const HIDDEN = /(\[(?:name|contact|photo removed|age removed|year|detail removed|address removed)\])/;
/** Applies a change to the text between earlier placeholders, so running redaction twice changes nothing. */
const outside = (text: string, f: (s: string) => string) => text.split(HIDDEN).map((p, i) => (i % 2 ? p : f(p))).join("");

/** Bare domains that are products or libraries, not somebody's site. */
const TECH = new Set(["system.io", "java.io", "system.net", "microsoft.net", "booking.com", "monday.com", "amazon.com", "amazon.co.uk", "hotels.com", "cars.com", "salesforce.com", "socket.io", "asp.net", "ado.net", "vb.net", "ml.net", "draw.io", "fly.io", "quay.io", "redis.io", "crates.io", "readme.io", "character.ai", "otter.ai", "jasper.ai"]);
const TLD = "com|net|org|io|me|co|uk|de|se|ca|au|eu|dev|tech";
/** Bare web addresses. The common endings count in any case; the rest only in all lower or all upper case, so that a
 *  missing space ("done.It") is not taken for a country. */
const ANY_CASE = "com|net|org|dev|tech|io";
const ONE_CASE = "me|uk|ca|au|eu|co|ai|de|se|nl|fr|es|it|pl|ie|be|at|ch|dk|no|fi|pt|cz|ro|hu|gr|nz|za|design|studio|blog|online|info|xyz|app|site|page";
const DOMAIN = new RegExp(String.raw`(?<![\p{L}\p{N}-]|[\p{L}\p{N}-]\.)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:${ANY_CASE}|${ONE_CASE})\b(?!\.\p{L})(?:\/[^\s<>"|,;]*)?`, "giu");
const anyCase = new RegExp(`^(?:${ANY_CASE})$`, "i");
function domain(m: string): string {
  const host = m.split("/")[0], end = host.slice(host.lastIndexOf(".") + 1);
  if (TECH.has(host.toLowerCase())) return m;
  return anyCase.test(end) || end === end.toLowerCase() || host === host.toUpperCase() ? "[contact]" : m;
}
/** Account names after a label. "/" is not a label separator ("GitHub/GitLab pipelines"). */
const HANDLE = /\b(linked ?in|github|gitlab|twitter|instagram|facebook|tiktok|skype|wechat|weixin|whatsapp|telegram|signal(?= +(?:id|username|handle)\b)|discord|snapchat|kakao(?:talk)?|line(?= +id\b)|portfolio|behance|dribbble)\b((?: +(?:profile|url|username|name|handle|id))?)([ \t]*[:=][ \t]*|[ \t]*-[ \t]+)(?!\[)([^\s,;|•·]+)(?=([^\n]{0,3}))/gi;
/** Only a value shaped like an account is hidden: an @, an underscore, a dot or digits inside it, an "in/" path, or one
 *  word, not all capitals, that follows ":" and ends the segment. Anything after "Portfolio" has to look like a link.
 *  "LinkedIn: grew followers" and "GitHub - Actions" stay. */
function account(m: string, service: string, kind: string, sep: string, value: string, after: string): string {
  const v = value.replace(/[.)]+$/, "");
  const link = v.startsWith("@") || /^(?:in)?\//i.test(v);
  const shaped = /@|_|\p{L}\.\p{L}|\p{L}.*\d|\d.*\p{L}|^\d{5,}$|#\d/u.test(v);
  const alone = /[:=]/.test(sep) && /\p{Ll}/u.test(v) && /^[.)]?[ \t]*(?:$|[|,;•·\t])/.test(after);
  const hide = /^portfolio$/i.test(service) ? link : link || shaped || alone || /username|handle|\bid\b/i.test(kind);
  return hide ? `${service}${kind}${sep}[contact]` : m;
}
/** A bare account path such as "github/sunny92": lower case, alone in its segment, with a digit or underscore. */
const PATH_HANDLE = /(^|[|;,•·])([ \t]*(?:linkedin|github|gitlab|twitter|instagram|facebook|tiktok|behance|dribbble)\/)(?=[^\s|,;]*[\d_])[^\s|,;]+(?=[ \t]*(?:$|[|,;•·]))/gm;
const X_HANDLE = /(^|[|;•·])([ \t]*X *: *)(?:@[\w.]{2,}|[\w.]*[\d_.][\w.]*)(?=[ \t]*(?:$|[|,;•·]))/gm;
const SPACED_EMAIL = new RegExp(String.raw`(?<![^\s<>()[\]{},;:"|])[^\s<>()[\]{},;:"|]+ *@ *[\p{L}\p{N}-]+(?: *\. *[\p{L}\p{N}-]+)*?(?: +\. *| *\. +)(?:${TLD})\b(?: *\. *[a-z]{2}\b)?`, "giu");
const WORD_EMAIL = new RegExp(String.raw`(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+ +\(?at\)? +(?!(?:the|a|an|our|this)\b)[\p{L}\p{N}-]+(?: +\(?dot\)? +[\p{L}\p{N}-]+)*? +\(?dot\)? +(?:${TLD})\b(?: +\(?dot\)? +[a-z]{2}\b)?`, "giu");
const PROVIDER_EMAIL = /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+ +at +(?:gmail|googlemail|yahoo|outlook|hotmail|icloud|protonmail|proton|aol|gmx) *(?:\.| dot ) *[a-z]{2,3}\b/giu;
const DAY = String.raw`(?:\d{1,2}[/.]){0,2}(?:19|20)\d{2}`;
/** Dates and year ranges, which look like phone numbers to the rule below. */
const DATES = new RegExp(String.raw`(?=\d)(?<![\d+][ ./()-]{0,2}|\d)(?:${DAY} *(?:-|to) *(?:${DAY}|\d{2}(?!\d))|(?:\d{1,2}[/.]){1,2}(?:19|20)\d{2})(?![./-]?\d)`, "g");
/** Runs of years ("2012/2014/2016") and counted quantities ("100 000 000 rows") are not phone numbers either. */
const NUMBERS = /(?<![\d+])(?:(?:19|20)\d{2}(?:\/(?:19|20)\d{2})+(?![\d/])|[1-9]\d{0,2}(?: \d{3}){2,}(?= +(?:rows|records|orders|users|items|units|events|lines|transactions|requests|messages|customers|parcels|shipments|pounds|euros|dollars|EUR|USD|GBP)\b))/g;
const PHONE_LABEL = /((?:\b(?:phone|tel|telephone|mobile|mob|cell|whatsapp|signal(?: +id)?|telegram|ph|contact|call|fax)\b\.?|[📞☎📱📲✆]\uFE0F?)[ \t]*(?:no\.?|number|me|details|id|#)?[ \t]*(?:\([^)\n\d]{0,20}\))?[ \t]*[:|=-]?[ \t]*)(\+?\(?\d[\d ()./-]{5,}\d)/giu;
const digits = (s: string) => s.replace(/\D/g, "").length;
/** Applies phone rules with dates, runs of years and counted quantities held out of their reach. */
function numbers(text: string, f: (s: string) => string): string {
  const held: string[] = [];
  const hold = (m: string) => String.fromCharCode(0xe000 + held.push(m) - 1);
  return f(text.replace(NUMBERS, hold).replace(DATES, hold)).replace(/[-]/g, (c) => held[c.charCodeAt(0) - 0xe000] ?? c);
}
const byLabel = (s: string) => s.replace(PHONE_LABEL, (m, label, num) => (digits(num) >= 7 ? `${label}[contact]` : m));
const labelledPhones = (s: string) => numbers(s, byLabel);
const phones = (text: string) => numbers(text, (s) => byLabel(s)
  .replace(/\+?\(?\d[\d \t()./-]{7,}\d/g, (m) => (digits(m) >= 9 ? "[contact]" : m))
  .replace(/\d{3}-\d{4}(?<=(?:^|[|;,•·:])[ \t]*\d{3}-\d{4})(?=[ \t]*(?:$|[|;,•·]))/gm, "[contact]"));
/** "Data Engineer @ Booking.com" names a job and an employer. With spaces on both sides of the @, one capitalised word
 *  before it and a capitalised one after it that is not a mail provider, it is not read as an email address. */
const AT_WORK = /(?<![^\s|,;(])(\p{Lu}\p{Ll}+) @ (?=\p{Lu})(?!(?:[Gg]mail|[Gg]ooglemail|[Yy]ahoo|[Oo]utlook|[Hh]otmail|i[Cc]loud|[Pp]roton|AOL|Aol|GMX|Gmx)\b)/gu;
const AT = "\u{f0000}";
/** Contact details first, so an address such as m.okafor@x goes whole before name parts are replaced; then every part of the name. */
function identity(input: string, source: string, name: string): string {
  let out = phones(plain(input)
    .replace(AT_WORK, `$1 ${AT} `)
    .replace(SPACED_EMAIL, "[contact]")
    .replace(WORD_EMAIL, "[contact]")
    .replace(PROVIDER_EMAIL, "[contact]")
    .replace(/(?<![^\s<>()[\]{},;:"|])[^\s<>()[\]{},;:"|]+\s*[([{]\s*at\s*[)\]}]\s*[^\s,;|]+(\s*[([{]\s*dot\s*[)\]}]\s*[^\s,;|]+)*/gi, "[contact]")
    .replace(/(?<![^\s<>()[\]{},;:"|])[^\s<>()[\]{},;:"|]*\s?@\s?[^\s<>()[\]{},;:"|]+\.\p{L}{2,}[^\s<>()[\]{},;"|]*/gu, "[contact]")
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"|]+/gi, "[contact]")
    .replace(/^[\s\S]*$/, labelledPhones)
    .replace(HANDLE, account)
    .replace(PATH_HANDLE, "$1$2[contact]")
    .replace(X_HANDLE, "$1$2[contact]")
    .replace(DOMAIN, domain)
    .replace(/(?<![^\s,;|()])[^\s,;|()]*@[^\s,;|()]*/g, "[contact]"))
    .replaceAll(AT, "@");
  const t = tokensFor(source, name);
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u1100-\u11ff]/u;
  const bounded = [
    ...t.words.filter((w) => !cjk.test(w)).map(esc),
    ...t.words.filter((w) => w.length >= 3 && !cjk.test(w)).map((w) => [...w].map(esc).join("[ .]+")), // J A N E
  ];
  const any = [...t.joined.map(esc), ...(bounded.length ? [`(?<!\\p{L})(?:${bounded.join("|")})(?!\\p{L})`] : []), ...t.words.filter((w) => cjk.test(w)).map(esc)];
  if (any.length) { const re = new RegExp(any.join("|"), "gu"); out = outside(out, (s) => replaceFolded(s, re, "[name]")); }
  if (/n[ée]e|maiden/i.test(out)) out = out.replace(/(?<! ) *(?:\( *)?(?<!\p{L})(?:n[ée]e|maiden name *:?) *\[name\](?: +\[name\])* *\)?/giu, "");
  return out
    .replace(/\b((?:signed|signature|initials) *[:-] *)(?:\p{Lu}\. ?){1,4}(?!\p{L})/giu, "$1[name]")
    .replace(/(?<!\p{L})\p{Lu}\.\s*(?=\[name\])/gu, "")
    .replace(/(\[name\])(?:\s+\p{Lu}\.(?!\p{L}))+/gu, "$1");
}

const STREET = "Street|St|Road|Rd|Avenue|Ave|Lane|Drive|Close|Way|Court|Terrace|Place|Crescent|Boulevard|Blvd|Gardens|Square|Row|Walk";
const STREET_LINE = new RegExp(String.raw`(^|[|;•·:])([ \t]*(?:[-*] *)?)(?:(?:[Ff]lat|[Aa]pt|[Aa]partment|[Uu]nit|[Ss]uite)\.? *\w+, *)?\d{1,5}[a-z]?,? +(?:\p{Lu}[\p{L}'.-]* +){1,3}(?:${STREET})\b\.?(?=[ \t]*(?:$|[,|;•·]))`, "gmu");
function addresses(text: string): string {
  return text
    .replace(/(^|[|;•·])([ \t]*)(?:(?:home|postal|current|residential|permanent|mailing) +)?address *[:|-][^\n|;•·]*/gim, "$1$2[address removed]")
    .replace(STREET_LINE, "$1$2[address removed]")
    .replace(/\p{Lu}[\p{L}-]*(?:straße|strasse|str\.|gasse|gatan|vägen) +\d+[a-z]?\b/gu, "[address removed]")
    .replace(/\b(?:[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)\b/g, "[address removed]")
    .replace(/\b(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC) \d{5}(?:-\d{4})?\b/g, "[address removed]");
}

/** A photo is a field or an attachment, never a word in a sentence: only segments that say nothing else are removed. */
const PHOTO_FIELD = /^[\s*_\-•\[(<]*(?:(?:(?:profile |passport )?(?:photo(?:graph)?|headshot)|profile picture) *(?:[:=]|- )(?: *(?:attached|enclosed|see\b).*|(?: *\S+){0,4})|(?:(?:please )?see )?(?:my )?(?:(?:attached|enclosed) )?(?:profile |passport )?(?:photo(?:graph)?|headshot)(?: +(?:is +)?(?:attached|enclosed|included|below|above|(?:available )?(?:up)?on request|available))?)[\])>.*_\s]*$/i;
const PHOTO_FILE = /!\[[^\]\n]*(?:photo|headshot|portrait)[^\]\n]*\]\([^)\n]*\)|(?<![\w.\/-])[\w.\/-]{0,80}?(?:photo|headshot|portrait|selfie)[\w-]{0,40}\.(?:jpe?g|png|gif|heic|webp|bmp|tiff?)\b/gi;
function photos(line: string): string {
  return line.split(/([|\t•;]|·)/).map((p, i) => (i % 2 || !PHOTO_FIELD.test(p) ? p : p.replace(/^(\s*(?:[-*] +)?)[\s\S]*?(\s*)$/, "$1[photo removed]$2"))).join("").replace(PHOTO_FILE, "[photo removed]");
}

/** Field names for personal details, in any case, with or without Markdown emphasis. */
const FIELDS = "gender identity|sexual orientation|gender|sex|pronouns?|nationality|citizenship|marital status|civil status|religion|ethnicity|race|date of birth|birth ?date|birthday|birth ?year|year of birth|place of birth|y\\.?o\\.?b\\.?|d\\. ?o\\. ?b\\.?|dob|born(?= *[:=])|age|geburtsdatum|geburtsort|geschlecht|familienstand|staatsangeh(?:ö|oe)rigkeit|date de naissance|fecha de nacimiento";
/** One field, or two joined with "/", with an optional bracketed note: "Date of Birth (DD/MM/YYYY)". */
const FIELD = String.raw`(${FIELDS})(?!\p{L})(?: *\([^)\n]{0,30}\))?(?: *\/ *(?:${FIELDS})(?!\p{L}))*[*_]*(?: *\([^)\n]{0,30}\))?`;
const LABEL = new RegExp(String.raw`^\s*(?:[-*•]\s+)*[*_]*${FIELD} *(?:[:=][*_]*|-(?= )|(?<= )-|(?<=(?:birth ?year|year of birth|birth ?date) *)(?=\d)|$)`, "iu");
/** Columns copied out of a PDF: a field, a tab or a wide gap, and a short value that ends the column. */
const COLUMN = new RegExp(String.raw`(^[ \t]*|\t| {2,})${FIELD}(?:\t| {2,})[ \t]*[^\s|]+(?: [^\s|]+){0,3}(?=[ \t]*$|\t| {2,}|\|)`, "giu");
const AGE_FIELD = /birth|born|geburt|naissance|nacimiento|y\.?o\.?b|d\.? ?o\.?b|^age$/i;
const VALUE = /^\s*[*_]*(female|male|woman|man|non-binary|married|single|divorced|widowed|unmarried|civil partnership|(?:she|he|they) *\/ *(?:her|him|them)(?: *\/ *(?:hers|his|theirs))?)[*_]*\s*$/i;
const NATIONAL = /^\s*(?:[Dd]ual )?\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+)? (?:citizen|national|citizenship|nationality)\.?\s*$/u;
const personal = (s: string) => VALUE.test(s) || NATIONAL.test(s);
/** "Female, married, British citizen": two or more personal values in a short list are removed one by one. */
function listed(seg: string): string {
  const items = seg.split(/([,\/])/);
  const values = items.filter((x, i) => !(i % 2));
  if (values.length < 2 || values.filter(personal).length < 2 || values.some((x) => x.trim().split(/\s+/).length > 3)) return seg;
  return items.map((x, i) => (!(i % 2) && personal(x) ? x.replace(/\S(?:[\s\S]*\S)?/, "[detail removed]") : x)).join("");
}
/** Personal details wherever they sit in a line: "Label: value", "Label | value", or a bare value between separators. */
function details(input: string): string {
  const line = input.replace(COLUMN, (_, gap: string, field: string) => `${gap}${AGE_FIELD.test(field) ? "[age removed]" : "[detail removed]"}`);
  const parts = line.split(/([|\t•·;])/);
  let swallow = "";
  for (let i = 0; i < parts.length; i += 2) {
    const seg = parts[i];
    if (!seg.trim()) continue;
    const m = LABEL.exec(seg);
    const mark = m && AGE_FIELD.test(m[1]) ? "[age removed]" : "[detail removed]";
    if (swallow) { parts[i] = swallow; swallow = ""; }
    else if (m) { parts[i] = mark; if (!seg.slice(m[0].length).trim()) swallow = mark; }
    else if (personal(seg)) parts[i] = "[detail removed]";
    else parts[i] = listed(seg);
  }
  return parts.join("");
}

const SCHOOL = /^(education|academic background|education (and|&) (training|qualifications)|qualifications)\s*:?$/i;
const OTHER_SECTION = /^(experience|work|employment|career|skills|projects|summary|profile|certifications?|interests|languages|references|volunteering)\b.{0,20}$/i;
const MONTHS = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\b(present|current|now|to|until|graduated)\b/gi;
const datesOnly = (l: string) => /\d{2}/.test(l) && !/\p{L}/u.test(l.replace(MONTHS, "").replace(/\[year\]/g, ""));
const noYears = (l: string) => l.replace(/\b(?:19|20)\d{2} *- *\d{2}\b/g, "[year]").replace(/\b(19|20)\d{2}\b/g, "[year]").replace(/(?<![\p{L}\d])['’‘]\d{2}\b/gu, "[year]");
/** Years go from education lines, the date lines that follow them and anything under an education heading. */
function educationYears(lines: string[]): string[] {
  let section = false, carry = 0;
  return lines.map((l) => {
    const t = l.trim();
    if (!t) return l;
    if (SCHOOL.test(t)) section = true;
    else if (OTHER_SECTION.test(t)) { section = false; carry = 0; }
    if (isEducation(l)) { carry = 2; return noYears(l); }
    const near = carry > 0;
    carry--;
    return section || (near && datesOnly(t)) ? noYears(l) : l;
  });
}
const MONTH = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?`;
const WHEN = String.raw`(?:\d{1,4}[./-]\d{1,2}[./-]\d{1,4}|\d{1,2} \d{1,2} (?:19|20)\d{2}|\d{1,2}(?:st|nd|rd|th)?[ -]+(?:of +)?${MONTH}(?:,?[ -]*'?\d{2,4})?|${MONTH} +\d{1,2}(?:st|nd|rd|th)?(?:,? *\d{4})?|(?:${MONTH},? +|\d{1,2}[./])?(?:19|20)\d{2})(?![\p{L}\d])`;
/** "date of birth", "DOB" and "born" are only redacted when a date follows: "Validated DOB fields" is work. */
const BIRTH_DATE = new RegExp(String.raw`\b(?:date of birth|d\.? ?o\.? ?b\b\.?)(?: *\([^)\n]{0,20}\))? *(?:[:=-]|is\b|was\b)? *${WHEN}`, "giu");
const BORN = new RegExp(String.raw`\b[Bb][Oo][Rr][Nn]\b *:? *(?:(?:on|in) +)?(?:(?:the +)?(?:\p{Lu}[\p{L}.'-]*,? +){1,4}(?:(?:on|in) +)?)?(?:\d{1,4}[./-]\d{1,2}[./-]\d{1,4}|\d{1,2}(?:st|nd|rd|th)?[ -]+(?:of +)?(?:[Jj]an|[Ff]eb|[Mm]ar|[Aa]pr|[Mm]ay|[Jj]un|[Jj]ul|[Aa]ug|[Ss]ep|[Oo]ct|[Nn]ov|[Dd]ec|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Za-z]*\.?(?:,?[ -]*'?\d{2,4})?|(?:(?:[Jj]an|[Ff]eb|[Mm]ar|[Aa]pr|[Mm]ay|[Jj]un|[Jj]ul|[Aa]ug|[Ss]ep|[Oo]ct|[Nn]ov|[Dd]ec|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Za-z]*\.?(?: +\d{1,2}(?:st|nd|rd|th)?)?,? +|\d{1,2}[./])?(?:19|20)\d{2})(?![\p{L}\d])`, "gu");

function scrub(input: string, name: string): string {
  const out = addresses(identity(input, input, name))
    .split("\n").map((l) => details(photos(l))).join("\n")
    .replace(/\((?:she|he|they)\s*\/\s*(?:her|him|them)\)/gi, "[detail removed]")
    .replace(/\b(age|aged) *[:-]? *\d{2}\b/gi, "[age removed]")
    .replace(BIRTH_DATE, "[age removed]")
    .replace(BORN, "[age removed]")
    .replace(/\b\d{2} *(?:- *)?(?:years?|yrs?)(?: *- *| +)old\b/gi, "[age removed]")
    .replace(/\b\d{2} *y\/o\b/gi, "[age removed]")
    .replace(/\b\d{2} *(?:years?|yrs?) +of +age\b/gi, "[age removed]")
    .replace(/\b(I(?: am|['’]m) +)\d{2}(?=[ \t]*(?:$|[.;!](?!\d)|,|(?:years?|yrs?) +old\b|and\b))/gm, "$1[age removed]")
    .replace(/(?<![\p{L}.])b\. *(?:19|20)\d{2}\b/gu, "[age removed]");
  return educationYears(out.split("\n")).join("\n");
}

/** Remove identity signals: name, contact details, links and handles, photo, age, date of birth, personal-detail and address lines,
 *  and years in education. Work-history date ranges are kept (needed for experience), so not every age signal can be removed. */
const cache = new Map<string, string>();
export function redact(input: string, name: string): string {
  const key = `${name.length}:${name}${input}`;
  let v = cache.get(key);
  if (v === undefined) {
    if (cache.size >= 2000) cache.delete(cache.keys().next().value!);
    cache.set(key, (v = scrub(input, name)));
  }
  return v;
}

/** The form two pieces of resume text are compared in: spacing, dash style and compatibility characters do not count. */
export const flatQuote = (s: string) => plain(s).replace(/\s+/g, " ").trim();
const wordsOf = (s: string) => flatQuote(s).replace(/\[(?:name|contact|photo removed|age removed|year|detail removed|address removed|removed|redacted|\.\.\.|…)?\]/gi, " ").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** True when a quote is one line of the resume with words only taken away: how a quote from edited outgoing text is
 *  checked. A word that is not in that line, or is out of order, fails. */
export function cutFrom(quote: string, resume: string): boolean {
  const want = wordsOf(quote);
  return want.length > 0 && resume.split("\n").some((line) => { let i = 0; for (const w of wordsOf(line)) if (w === want[i]) i++; return i === want.length; });
}
/** Redacts already-saved text, leaving it untouched when nothing would be hidden: a restyled dash must not read as a changed result. */
export function redactSaved(text: string, name: string): string {
  const out = redact(text, name);
  return flatQuote(out) === flatQuote(text) ? text : out;
}

/** A quote copied from the redacted resume stays exactly as it is (redacting a fragment again can read it differently); anything else is redacted. */
export function redactQuote(quote: string, resume: string, name: string): string {
  const clean = redact(resume, name);
  return clean.includes(quote) || flatQuote(clean).includes(flatQuote(quote)) ? quote : redact(quote, name);
}

/** Removes every known person's name and any contact detail from free text such as a reviewer's reason or a job title.
 *  Unlike redact() it leaves ordinary words about photos, dates or education alone. */
export const redactNames = (text: string, people: Pick<Candidate, "name" | "text">[]) => people.reduce((s, p) => identity(s, p.text, p.name), identity(text, "", ""));
export const displayName = (c: Pick<Candidate, "id" | "name">, blind: boolean) => (blind ? `Candidate ${c.id}` : c.name);
