# 04: Orders board with statuses, search, and filters

**What to build:** The Owner sees all Orders grouped by status (New, Preparing, Shipped, Delivered, Cancelled), moves an Order through statuses (each move logged as an Order Event), and finds orders via search/filter — one-handed, large tap targets.

**Blocked by:** 03 (Orders exist to board)

**Status:** code-complete — build+lint pass; live check blocked on keys

- [x] Board grouped by status with counts; status transition writes an `order_events` row with actor (`/orders`, `POST /api/orders/[id]/transition`, STATUS_FLOW enforced server-side)
- [x] Search by customer name/phone and filter by status (date filter: not implemented — search+status only)
- [x] Cancelled reachable from New/Preparing; Delivered is terminal for the MVP flow (enforced in STATUS_FLOW)
- [x] Stale unconfirmed Drafts surfaced as a badge/reminder on the board — never auto-confirmed (OQ11)
