# 05: Customer history + WhatsApp confirmation

**What to build:** The Owner opens a Customer to see order count, total spent, and past Orders; and taps one button to send the order confirmation to the Customer on WhatsApp via a prefilled `wa.me` message (no paid API).

**Blocked by:** 03 (Customers/Orders), 04 (board context for the button)

**Status:** code-complete — build+lint pass; live check blocked on keys

- [x] Customer page: history, order count, total spent (computed server-side; `/customers`, `/customers/[id]`)
- [x] Confirmation message with order summary; `wa.me` link opens WhatsApp to the Customer's number (`lib/notifier.ts`; default template — per-Business `message_templates` override not yet wired into UI)
- [x] No Cloud API, no auto-send — Owner taps send (plain anchor link)
