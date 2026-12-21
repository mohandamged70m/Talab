# V3 is a single-client, single-user delivery

Status: accepted 2026-12-21.

Talab V3 is the final version delivered to exactly one client: one Seller row,
one Owner login, one WhatsApp number. It is not a multi-tenant SaaS release.
The client asked for the working system, not for a subscription product.

Consequences:

- No billing, plans, subscriptions or payment integration inside the app. The
  client pays outside the product; `usage_counters` stays as a cost guard only.
- No helper/team roles: the v2 schema is one Seller per Clerk user, and adding
  members would be the largest remaining structural change for no client need.
- The WhatsApp worker keeps a single Baileys session (ADR-0004); multi-session
  routing is out of scope.
- Features are judged by "does the client use it daily", not by "can another
  seller sign up". Instagram DM ingestion, automatic follow-ups, the public
  storefront and the Cloud API are out of scope.
- Privacy, backups, documentation and handoff are part of the release because
  the client owns the running system after handoff.

If Talab ever becomes a product for many sellers, that is a new major version
with its own tenancy, billing and WhatsApp onboarding decisions.
