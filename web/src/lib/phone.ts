/** Egyptian phone/digit normalization — lifted from the ticket-02 prototype core. */

/** Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits -> Western digits. */
export function toWesternDigits(s: string | null | undefined): string | null | undefined {
  if (s == null) return s;
  return String(s)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function cleanText(s: string | null | undefined): string | null {
  if (s == null) return null;
  const t = toWesternDigits(s)?.replace(/\s+/g, " ").trim();
  return t ? t : null;
}

/** Search needle: Arabic-Indic digits -> Western, keep digits only (matches +20 numbers by substring). */
export function phoneSearchDigits(raw: string | null | undefined): string {
  if (raw == null) return "";
  return (toWesternDigits(String(raw)) ?? "").replace(/[^\d]/g, "");
}

/** Strip PostgREST filter metacharacters from a user search term. */
export function escapeSearchTerm(raw: string): string {
  return raw.replace(/[%_,()\\*!]/g, " ").replace(/\s+/g, " ").trim();
}

/** -> "+20" E.164 string, or null if absent/invalid Egyptian mobile (1xxxxxxxxx national). */
export function normalizePhoneE164(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  let d = toWesternDigits(String(raw))?.replace(/[^\d+]/g, "") ?? "";
  if (d.startsWith("+20")) d = d.slice(3);
  else if (d.startsWith("0020")) d = d.slice(4);
  else if (d.startsWith("20") && d.length === 12) d = d.slice(2);
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  return /^1\d{9}$/.test(d) ? `+20${d}` : null;
}
