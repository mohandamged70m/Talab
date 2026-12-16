import type { Locale } from "./i18n";

// Local copy (type-only import above): keeps this module importable from
// any component without pulling i18n.ts's server-only code along.
export function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
}

/** Display formatting for money/counts — single Intl convention for the
 *  whole app (Web Interface Guidelines: no hardcoded number formats).
 *  Locale-aware: ar-EG Latin numerals by default, en-US in English. */

export function formatCount(n: number, locale: Locale = "ar"): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(n);
}

/** EGP currency; keeps satoshis (2dp) only when the amount has them. */
export function formatMoneyEGP(n: number, locale: Locale = "ar"): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
  }).format(n);
}
