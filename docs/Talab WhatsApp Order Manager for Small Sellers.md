# Talab: WhatsApp Order Manager for Small Sellers

*Project brief, PRD, architecture, business model and delivery plan. Working name: Talab (طلب).*

## 1. Overview

**One-liner:** Talab turns messy WhatsApp and Instagram order chats into clean, trackable orders in two taps, using AI that understands Egyptian Arabic.

**Problem.** Small online sellers (clothing, home food, sweets, accessories) get most of their orders as chat messages, voice notes and screenshots. They retype orders into a notebook, forget some, get addresses or quantities wrong, and cannot tell which customers order repeatedly.

**Solution.** A mobile-first web app (PWA). The seller shares a chat message, screenshot or voice note straight from WhatsApp into Talab. AI extracts customer name, phone, address, items and quantities into a draft order. The seller confirms with one tap, and the order moves through a simple status board. Every customer builds up a history automatically.

**Target users:** Solo owners and 1-3 person teams selling through WhatsApp and Instagram in Egypt (later MENA), handling roughly 10-200 orders per month.

**Positioning:** Not a full e-commerce store and not a heavy CRM. Talab is the missing layer between the chat and the notebook.

**Dual purpose:** A real product for a real client, and a portfolio case study that shows the full journey from problem to measured result.

## 2. Goals and Non-Goals

**Goals**

- Capture an order in under 15 seconds (versus 1-2 minutes manually).
- Zero lost orders: every incoming order lands on the board.
- Arabic-first, RTL, fast on a cheap Android phone.
- Near-zero infrastructure cost during the pilot.

**Non-goals for the MVP**

- Online payments, inventory sync, courier integrations, a public storefront.
- Auto-replying to customers.
- WhatsApp Cloud API ingestion (planned as a later paid upgrade).

## 3. Users

- **Owner (primary):** uses only a phone, switches between WhatsApp and Talab all day, wants speed over features.
- **Helper (secondary, P1):** packs and ships orders; only needs to see orders in Preparing and Shipped.
- **Admin (internal):** you, for support and usage monitoring.

## 4. Product Requirements (PRD)

### 4.1 User stories

- As an owner, I share a customer's WhatsApp message to Talab and get a ready draft order, so I stop retyping.
- As an owner, I upload a screenshot or voice note and get the same result.
- As an owner, I fix any wrong field before confirming, so I trust the data.
- As an owner, I see all orders by status, so nothing gets forgotten.
- As an owner, I open a customer and see past orders and total spent, so I can reward repeat buyers.
- As an owner, I tap one button to send an order confirmation to the customer on WhatsApp.
- As an owner, I see today's orders, revenue and best sellers in one glance.

### 4.2 Functional requirements

**P0 (MVP)**

| ID | Feature | Details |
| --- | --- | --- |
| F1 | Auth and business setup | Sign up, create a business, Arabic and English UI, RTL |
| F2 | Order capture | Paste text, PWA Share Target (text and images), screenshot upload, voice note upload |
| F3 | AI extraction | Returns draft order as structured JSON with per-field confidence; missing fields stay empty, never invented |
| F4 | Review and confirm | Editable draft; low-confidence fields highlighted; confirm creates the order |
| F5 | Orders board | Statuses: New, Preparing, Shipped, Delivered, Cancelled; search and filters |
| F6 | Customers | Auto-match by normalized phone number; history, order count, total spent |
| F7 | WhatsApp confirmation | wa.me link with a prefilled Arabic template (no paid API) |
| F8 | Daily summary | Orders today, revenue, top items, repeat customers |

**P1**

- Product catalog with prices (AI matches item names, totals are calculated).
- Helper role with limited view.
- Delivery fee, cash-on-delivery flag, order notes.
- CSV export.
- Status-update message templates (shipped, out for delivery).

**P2**

- WhatsApp Business Cloud API ingestion via webhook (paid tier).
- Automatic follow-up questions for missing info (address, size).
- Courier export formats.
- Instagram DM ingestion.

### 4.3 AI requirements

- Understand Egyptian Arabic, Franco-Arabic (Arabizi), mixed Arabic-Indic and Western digits, typos and informal phrasing.
- Use Gemini structured output with a fixed JSON schema.
- Return confidence per field; anything under the threshold is highlighted for review.
- Never fabricate: unknown values are null.
- Human-in-the-loop in the MVP: nothing becomes an order without the owner's confirmation.
- Quality target: at least 90% field-level accuracy on a test set of about 100 real messages (collected with the client's consent and anonymized).

### 4.4 Non-functional requirements

- **Performance:** extraction result in under 5 seconds for text; under 10 seconds for image or audio.
- **Usability:** one-handed use, large tap targets, works on low-end Android over weak mobile data.
- **Privacy:** customer phone numbers and addresses are personal data. Check the requirements of Egypt's personal data protection law (Law 151 of 2020) before launch. Raw screenshots and audio are deleted after a retention window (for example 7-30 days) once the order is confirmed.
- **Security:** row-level security on every table, signed URLs for media, no secrets on the client.
- **Reliability:** if AI fails or times out, the owner can still create the order manually.

### 4.5 Success metrics

| Metric | Target for the pilot |
| --- | --- |
| Time to capture one order | Under 15 seconds |
| AI correction rate (fields edited by the owner) | Under 15% |
| Orders recorded versus actual orders | 100% |
| Active days per week | At least 5 |
| Client feedback | Written testimonial plus before and after numbers |

### 4.6 Key risks

| Risk | Mitigation |
| --- | --- |
| iOS Safari does not support Web Share Target | Android first (dominant in Egypt); iOS users get paste and screenshot upload |
| AI misreads addresses | Always show the draft for confirmation; highlight low confidence; keep original text beside the draft |
| Free-tier AI limits change or throttle | Add per-business rate limits and a fallback to manual entry; verify current limits before launch |
| Sellers will not change habits | Keep the flow to two taps; onboard the client in person and watch real usage |
| Privacy concerns about chat data | Short retention, clear consent note, no training on client data |

## 5. Tech Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js (App Router), TypeScript, Tailwind | Your core stack; PWA support; RTL friendly |
| PWA | Web app manifest with share\_target, service worker | Share from WhatsApp straight into the app |
| Auth | Clerk (organizations) | Fast setup; multi-user businesses later |
| Database | Supabase Postgres with RLS | Free tier, relational data, pg\_trgm for fuzzy matching |
| File storage | Supabase Storage (private bucket) | Screenshots and voice notes with signed URLs |
| AI | Gemini API (Flash-tier model) | Handles text, images and audio in one API; structured JSON output |
| Hosting | Vercel | Simple deploys; note that the free Hobby plan has non-commercial terms, so check this before charging clients |
| Payments | Lemon Squeezy for international cards; evaluate a local option (Paymob or Fawry) for Egyptian customers | Local card and wallet acceptance matters in Egypt |
| Monitoring | Vercel logs, Sentry free tier, simple usage table | Zero cost |
| Validation | Zod | Validate AI output before saving |

## 6. Architecture

### 6.1 High-level flow

1. The owner shares a message, screenshot or voice note to Talab (Share Target), or pastes or uploads it inside the app.
2. The Next.js API route /api/ingest authenticates the user (Clerk), checks the per-business rate limit, and stores the raw input in an inbox\_items row (media goes to private storage).
3. The server sends the content to Gemini with a system prompt and a JSON schema, in the business's language and with Egyptian-dialect guidance.
4. The response is validated with Zod, normalized (phone to E.164 with +20, digits to Western numerals, whitespace cleaned), and matched against existing customers by phone and against the catalog by fuzzy name (pg\_trgm).
5. A draft order is returned to the client with per-field confidence.
6. The owner edits and confirms. The server creates the order, order\_items and an order\_events record, and links or creates the customer.
7. The owner moves the order through statuses; each change is logged as an event. A wa.me link with a prefilled template is generated on demand.

### 6.2 Components

- **Web client (PWA):** capture screen, review screen, board, customers, summary, settings.
- **API layer (Next.js route handlers):** ingest, confirm order, update status, customer lookup, summary queries.
- **AI service module:** prompt, schema, retries, timeout, token and usage logging.
- **Data layer (Supabase):** Postgres with RLS, Storage, scheduled cleanup job for raw media.
- **Later:** WhatsApp Cloud API webhook receiver that feeds the same ingest pipeline.

### 6.3 Data model

- **businesses:** id, owner\_id (Clerk), name, language, currency, message\_templates, created\_at
- **members:** business\_id, user\_id, role (owner, helper)
- **customers:** id, business\_id, name, phone\_e164 (unique per business), default\_address, notes, created\_at
- **products (P1):** id, business\_id, name, aliases, price, active
- **inbox\_items:** id, business\_id, source (text, image, audio), raw\_text, media\_path, ai\_result (jsonb), status (draft, confirmed, discarded), created\_at
- **orders:** id, business\_id, customer\_id, status, address, delivery\_fee, total, payment\_method, notes, source\_inbox\_id, created\_at
- **order\_items:** id, order\_id, product\_id (nullable), name, quantity, unit\_price, variant (size, color)
- **order\_events:** id, order\_id, from\_status, to\_status, actor\_id, created\_at
- **usage\_counters:** business\_id, month, ai\_calls, orders\_created

Every table carries business\_id, and RLS policies restrict access to members of that business.

### 6.4 AI extraction contract

Input: raw text, image or audio plus business context (language, optional catalog). Output JSON:

- customer\_name, phone, address
- items: list of name, quantity, variant
- delivery\_notes, payment\_hint
- confidence per field (0 to 1)
- missing\_fields: list of fields the message did not contain

Rules in the prompt: extract only what is stated, use null for anything missing, keep the original wording of the address, and return JSON only.

### 6.5 Security and privacy

- RLS on all tables; server-side checks on every API route.
- Private storage bucket, signed URLs with short expiry.
- Scheduled job deletes raw media after the retention window.
- Gemini API key only on the server; per-business rate limits to protect the free quota.
- A short consent note for the seller: customer data is processed to build orders and is not used to train models.

### 6.6 Cost estimate for the pilot

Vercel, Supabase, Clerk and Sentry free tiers plus Gemini free-tier or very low per-call cost should keep the pilot near zero. Verify current plan limits and terms before onboarding the client.

## 7. Business Model

**Customer segments:** Online sellers on WhatsApp and Instagram (clothing, home food, bakeries, accessories, cosmetics), then small restaurants and service businesses.

**Value proposition:** Fewer mistakes, no forgotten orders, repeat-customer insight, and hours saved every week, at a price a small seller can afford.

**Pricing hypotheses (to be tested, not final):**

| Plan | Price (EGP per month) | Includes |
| --- | --- | --- |
| Free | 0 | Up to about 30 orders per month, one user |
| Starter | about 149 | Up to about 300 orders, customer history, daily summary |
| Pro | about 349 | Unlimited orders, catalog, helper accounts, CSV export |
| Automation add-on | setup fee plus monthly | WhatsApp Cloud API ingestion and automatic follow-up questions |

**Unit economics:** the main variable cost is AI usage (small per extraction on Flash-tier models, but check current pricing) plus payment fees. Storage costs stay low thanks to short media retention. The goal is a healthy gross margin even at the Starter price.

**Go-to-market:**

- Start with your first client as a free or discounted pilot in exchange for a testimonial, numbers and portfolio rights.
- Ask that client for 2-3 referrals from other sellers.
- Post short Arabic demo videos (screen recording of share-to-order in 10 seconds) in seller groups on Facebook and WhatsApp, and on your own channels.
- Offer free setup to the first 10 sellers.

**Validation before heavy building:** talk to 5 sellers, watch how they currently log orders, and ask what they would pay.

**Revenue paths beyond subscriptions:** setup and customization services, white-label for agencies, and the automation add-on.

## 8. Delivery Plan (6 Weeks)

| Week | Focus | Output |
| --- | --- | --- |
| 0 | Validation and agreement | Interview 5 sellers, pick the pilot client, sign a simple agreement |
| 1 | Foundations | Next.js project, Clerk, Supabase schema with RLS, RTL layout, PWA manifest |
| 2 | Capture and AI | Ingest API, Gemini extraction with schema, Zod validation, review screen, text and screenshot input |
| 3 | Orders and customers | Orders board, status events, customer matching and history, wa.me confirmation |
| 4 | Share Target and voice | Share Target flow, voice note extraction, daily summary, error handling and manual fallback |
| 5 | Pilot | Onboard the client on their real phone, collect real messages, fix top friction points, build the accuracy test set |
| 6 | Polish and case study | Performance pass, usage metrics, testimonial, landing page, case study write-up |

**Definition of done for the MVP:** the client uses Talab for their real daily orders for at least a week, and you can show before and after numbers.

## 9. Working With the Client

Put a short written agreement in place, even if it is just a one-page message both sides confirm:

- Scope of the MVP and what is out of scope.
- Pilot is free or discounted; what happens after.
- You may show the project, screenshots (with customer data blurred) and metrics in your portfolio.
- How their customers' data is stored, how long, and who can access it.
- Who owns the code (recommended: you own it and license usage to the client, so you can reuse it as a product).
- Support expectations during the pilot.

## 10. Portfolio Case Study Outline

1. **The problem:** a day in the life of a WhatsApp seller, with a real quote from the client.
2. **The approach:** why share-to-order instead of copy and paste.
3. **The product:** a short demo video plus 3-4 screenshots.
4. **The AI:** how extraction works, accuracy results, and what you did about Egyptian dialect.
5. **The architecture:** a clean diagram and the key decisions (RLS, human-in-the-loop, Share Target).
6. **The results:** time per order before and after, orders captured, correction rate, client testimonial.
7. **What is next:** the Cloud API upgrade and the business plan.

Track these numbers from day one of the pilot so the case study has real evidence.

## 11. Immediate Next Steps

1. Choose the pilot client and book a 20-minute call to watch how they handle orders today.
2. Collect about 20-30 real order messages (anonymized, with permission) to test the AI prompt before building the UI.
3. Set up the repo, Supabase project and Clerk app.
4. Build the ingest endpoint and the extraction prompt first; this is the heart of the product.
5. Finalize the name and register the domain if you decide to keep it as a product.
