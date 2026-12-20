# Talab WhatsApp worker

Baileys listens on one WhatsApp number, turns each incoming 1:1 customer
message (text, image, voice note) into a Talab Inbox Item by calling
`POST /api/ingest/whatsapp` on the web app.

## Why a separate process

Vercel serverless cannot hold the WhatsApp WebSocket open. This worker is a
long-running Node service; the web app stays stateless. It needs a persistent
volume for the WhatsApp session (auth keys) and the dedupe file.

## Run locally

```sh
npm install
cp .env.example .env          # fill in the values
npm run dev
```

On first run a QR code prints in the terminal (or set `WA_PAIRING_PHONE` to get
an 8-digit pairing code instead). Scan it from **WhatsApp → Settings → Linked
devices → Link a device**. The session is saved under `WA_DATA_DIR/auth`, so
later runs reconnect without scanning.

## Deploy on Railway / Fly.io

Railway:

1. New project → Deploy from the repo, set **Root Directory** to `whatsapp-worker`
   (the Dockerfile is detected automatically).
2. Add a **Volume** mounted at `/data` and set `WA_DATA_DIR=/data`.
3. Set `TALAB_INGEST_URL` (e.g. `https://app.talab.app/api/ingest/whatsapp`) and
   `TALAB_INGEST_TOKEN` (must equal the web app's `WHATSAPP_INGEST_TOKEN`).
4. Deploy, open the logs, scan the QR (or set `WA_PAIRING_PHONE` and enter the
   pairing code on the phone).

Fly.io: `fly launch --dockerfile Dockerfile`, create a volume
(`fly volumes create wa_data --size 1`), mount it at `/data`, then
`fly secrets set TALAB_INGEST_URL=... TALAB_INGEST_TOKEN=... WA_DATA_DIR=/data`.

## Connection status

The worker reports its socket state (connected / waiting for QR / disconnected /
logged out) to the web app's `/api/ingest/whatsapp/status` endpoint, with a
heartbeat every minute while connected. The Talab UI (`/whatsapp` page, plus a
chip on the dashboard) shows whether the number is linked; a report older than
two minutes is shown as lost even if the last one said connected.

## What gets forwarded

- 1:1 chats only (groups, status, broadcasts and channels are ignored)
- not your own outgoing messages (`fromMe`)
- text, image (with caption) and voice-note/audio messages
- sender name and phone number when WhatsApp exposes them (PN JID; LID-only
  chats may have no phone)

The web app's `/api/ingest/whatsapp` route validates the media by magic bytes,
rate-limits, and feeds the same Ingest → Extractor pipeline as in-app captures.
Captured items land in `/inbox` as Drafts for the Owner to review.

## Operational notes

- Treat `WA_DATA_DIR/auth` like a private key: anyone with it can act as the
  linked number. Keep the volume private and never commit it.
- One socket per number. Two workers on the same session disconnect each other
  (status `440`). Rolling deploys must stop the old process first.
- Reconnect is automatic with backoff except on `loggedOut`, `forbidden`,
  `multideviceMismatch` and `connectionReplaced`; those need a human.
- WhatsApp can ban numbers that automate aggressively. Only receive here, keep
  replies human, and use a number you can afford to lose.
- `useMultiFileAuthState` is the simple path; for higher reliability move to
  `useSqliteAuthState` (Baileys production guide) once the pilot is stable.
