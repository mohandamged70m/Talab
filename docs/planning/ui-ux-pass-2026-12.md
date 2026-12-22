# UI/UX pass — December 2026

Follow-up to the frontend audit of 2026-12-16 (`.impeccable/audit/`, local
only). Scope chosen with the owner: fix real usability gaps on phone and
desktop alike, not a visual redesign.

## Shipped

| Commit | What |
| --- | --- |
| `aaeae28` | Small usability gaps: drawer phone row was labelled Payment; 24px order-name target raised to 44px; new-tab warning on the table's WhatsApp link; capture textarea focus outline restored; 40px home pills raised to 44px; summary skeleton matches the real grid at 320px. |
| `bc62029` | Accessibility: the orders table view now has valid ARIA table → row → cell structure with a real Status column header; sticky orders filter bar respects the iPhone safe area; printed Daily Summary excludes the mobile dock and capture pill. |
| `a98cc2c` | One button system: `components/ui/button.tsx` is the single source (variants, sizes, link CTA aliases); `components/ui.ts` keeps only notices and text links; the ~10 remaining hand-written button copies were replaced; unused teal palette removed. |
| `1f31a9d` | Performance: always-on backdrop blur removed from the orders filter bar, `transition-all` narrowed to the default transition, and the capture textarea stops forcing layout on every keystroke. `instant = false` re-evaluated and kept (lang/dir live on `<html>`, which cannot stream inside Suspense). |

## Verified

- `eslint` clean, `tsc --noEmit` clean, `vitest run`: 93 passed, 1 skipped.
- `next build` succeeds.
- Dev-server smoke test: `/`, `/privacy`, `/orders`, `/capture`,
  `/customers`, `/summary`, `/sign-in` all return 200 with Arabic RTL by
  default and no error markers.

## Still open

- **Rendered verification** at 320 / 390 / 768 / 1280 px, 200% zoom,
  light/dark and RTL/LTR in a real browser. The in-app browser engine did
  not start in the 2026-12-22 session, so only HTTP-level checks ran.
- **Auth-gated screens** (setup, review, settings, products, WhatsApp,
  customer/order detail) need a signed-in browser session with Clerk and
  a reachable Supabase to verify visually.
- **Touch targets below the project's 44px ideal**: 20px checkboxes and
  32px filter chips. Both pass WCAG 2.5.8 AA through the spacing
  exception; raising them is a visual decision.
- **CaptureForm is still a 924-line client component.** The layout work
  per keystroke is reduced, but splitting the thread/toolbar would need a
  dedicated refactor with behaviour tests.
