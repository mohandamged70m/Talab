/**
 * Shared class strings for non-button UI patterns: callouts and inline
 * text links. Every action (button, link CTA, icon action) lives in
 * `./ui/button.tsx` instead, so there is exactly one button system.
 */

/** Amber callout (shared text, stale drafts, fields needing review). */
export const warnNoticeCls =
  "rounded-xl border border-warn/30 bg-warn-soft p-3 font-medium text-warn";

/** Red failure box (server/network errors). */
export const errorNoticeCls =
  "rounded-xl border border-danger/30 bg-danger-soft p-3 font-medium text-danger";

/** Plain accent text link with back/forward icon (detail-page returns). */
export const accentLinkCls =
  "inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline underline-offset-4";
