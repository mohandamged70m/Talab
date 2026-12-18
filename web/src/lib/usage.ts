/** Usage/quota helpers (pure, client-safe). Seller-scoped reads/writes live in
 *  `lib/data/mutations.ts` (`getMonthlyAiCalls`, `incrementUsage`). */

export function monthKey(d = new Date()): string {
  // Quota resets at Cairo midnight, not UTC midnight.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
  }).format(d);
}

export function monthlyAiLimit(): number {
  const n = parseInt(process.env.TALAB_AI_MONTHLY_LIMIT ?? "1000", 10);
  return Number.isFinite(n) && n > 0 ? n : 1000;
}
