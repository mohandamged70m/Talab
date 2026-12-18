/** Calendar helpers. "Today" for an Egyptian seller means Africa/Cairo
 *  local midnight, NOT UTC midnight (UTC would start the day at 02:00/03:00
 *  local and misfile early-morning orders). */

const cairoParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** Cairo's UTC offset (ms) at an instant, DST-aware (Egypt: +2, +3 in DST). */
function cairoOffsetMs(at: Date): number {
  const p: Record<string, string> = {};
  for (const part of cairoParts.formatToParts(at)) p[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** UTC instant of the most recent Africa/Cairo midnight (inclusive start of the Cairo day containing `now`). */
export function cairoDayStartUtc(now: Date = new Date()): Date {
  const p: Record<string, string> = {};
  for (const part of cairoParts.formatToParts(now)) p[part.type] = part.value;
  const midnightAsUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
  // Two passes: the offset at the guessed instant settles the DST edge.
  let utc = midnightAsUtc - cairoOffsetMs(new Date(midnightAsUtc));
  utc = midnightAsUtc - cairoOffsetMs(new Date(utc));
  return new Date(utc);
}

/** Cairo calendar date key `YYYY-MM-DD` (matches SQL
 *  `(created_at at time zone 'Africa/Cairo')::date`). */
export function cairoDateKey(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Human-friendly Arabic date+time for order/draft cards. */
export function formatDateTimeAr(iso: string): string {
  return formatDateTime(iso, "ar");
}

/** Locale-aware date+time (Africa/Cairo calendar in both languages). */
export function formatDateTime(iso: string, locale: "ar" | "en" = "ar"): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    timeZone: "Africa/Cairo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Long-form Cairo calendar date for headings (e.g. weekday + day + month). */
export function formatCairoDate(locale: "ar" | "en", at: Date = new Date()): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    timeZone: "Africa/Cairo",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(at);
}
