import type { Candidate } from "./types";

const EDU = /(university|college|bsc|msc|b\.?sc|m\.?sc|b\.?a\.|m\.?a\.|b\.?eng|degree|graduat|class of|school|diploma|mba|bachelor|master)/i;

/** Remove identity signals: name, contact details, photo line, age or date of birth, and years on education lines.
 *  Work-history date ranges are kept (needed for experience), so this reduces but cannot remove every age signal. */
export function redact(text: string, name: string): string {
  const tokens = name.split(/[\s-]+/).filter((t) => t.length >= 3).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // contact details first, so an email such as m.okafor@x goes whole before name tokens are replaced
  let out = text.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[contact]");
  if (tokens.length) out = out.replace(new RegExp(`\\b(${tokens.join("|")})\\b`, "gi"), "[name]");
  out = out
    .replace(/\+?\(?\d[\d\s().-]{7,}\d/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[contact]" : m))
    .replace(/^.*\b(photo|headshot|photograph)\b.*$/gim, "[photo removed]")
    .replace(/\b(age|aged)\s*[:\-]?\s*\d{2}\b/gi, "[age removed]")
    .replace(/\b(date of birth|dob|born)\b\s*[:\-]?\s*[\w ,/.-]{4,24}/gi, "[age removed]")
    .replace(/\b(\d{2}|\d{1,2}\s*-?\s*year[- ]old)\b(?=\s*(years? old|y\/o))/gi, "[age removed]");
  return out.split("\n").map((l) => (EDU.test(l) ? l.replace(/\b(19|20)\d{2}\b/g, "[year]") : l)).join("\n");
}

export const displayName = (c: Candidate, blind: boolean) => (blind ? `Candidate ${c.id}` : c.name);
