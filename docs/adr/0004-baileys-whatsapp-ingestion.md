# Baileys (unofficial WhatsApp Web API) for inbound capture

Status: accepted 2026-12-20.

The web app can't hold a WhatsApp socket open (Vercel serverless), so inbound
WhatsApp capture runs as a separate long-lived worker (`whatsapp-worker/`) on
Railway/Fly.io using Baileys, the WhatsApp Web multi-device protocol. The
worker forwards each incoming 1:1 message (text, image, voice note) to
`POST /api/ingest/whatsapp`, authenticated by a shared bearer token that maps
the pilot number to one Seller; that route feeds the same Ingest → Extractor
pipeline as in-app captures, so quotas, media validation, storage and the Draft
review flow are unchanged. We chose this over the official WhatsApp Business
Cloud API because it uses the Owner's existing number with no per-conversation
fees, template approval or registered business number, and it can capture
every customer message instead of only those the Owner shares.

Trade-offs: Baileys is unofficial and can break when WhatsApp changes the
protocol; the linked number can be banned if it automates aggressively; the
session keys on the volume must be treated like a private key; and one socket
per number means a single worker owns the session. We mitigate by receiving
only (no automated replies), keeping the session on a private volume, and
reconnecting with backoff except on terminal disconnect codes. ADR-0002 still
holds for outbound messaging (`wa.me` links); this ADR only covers inbound
capture. The official Cloud API remains the P2 upgrade path.
