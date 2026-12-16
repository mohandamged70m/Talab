/**
 * Shared class strings for repeat UI patterns (buttons, notices,
 * links). One definition each so a token/shape change lands everywhere
 * at once instead of being copy-pasted per page. Small-size variants
 * (min-h-11 toolbar buttons etc.) stay local by design.
 */
export const primaryCtaCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 py-2 font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

export const secondaryCtaCls =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-accent px-6 py-2 font-semibold text-accent transition-colors duration-150 hover:bg-muted motion-reduce:transition-none";

/** Amber callout (shared text, stale drafts, fields needing review). */
export const warnNoticeCls =
  "rounded-xl border border-warn/30 bg-warn-soft p-3 font-medium text-warn";

/** Red failure box (server/network errors). */
export const errorNoticeCls =
  "rounded-xl border border-danger/30 bg-danger-soft p-3 font-medium text-danger";

/** Plain accent text link with back/forward icon (detail-page returns). */
export const accentLinkCls =
  "inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline underline-offset-4";

/** WhatsApp confirmation action (orders list + detail). */
export const whatsappCtaCls =
  "inline-flex min-h-11 items-center rounded-full bg-success px-4 py-2 font-semibold text-success-foreground transition-all duration-150 hover:bg-success-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";
