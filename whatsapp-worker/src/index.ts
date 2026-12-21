import { join } from "node:path";
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  isJidBroadcast,
  isJidNewsletter,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from "@whiskeysockets/baileys";
import P from "pino";
import qrcode from "qrcode-terminal";
import { loadConfig } from "./config.js";
import { ProcessedIds } from "./dedupe.js";
import { forwardMedia, forwardText, type IngestTarget } from "./forward.js";
import { isDirectChatJid, parseMessage, senderIdentity } from "./parse.js";
import { reportStatus, type StatusTarget, type WorkerStatus } from "./status.js";

const cfg = loadConfig();
const logger = P({ level: cfg.logLevel });
const target: IngestTarget = { url: cfg.ingestUrl, token: cfg.ingestToken };
const statusTarget: StatusTarget = { url: cfg.statusUrl, token: cfg.ingestToken };
/** Heartbeat while connected; the web UI treats an older report as stale. */
const HEARTBEAT_MS = 60_000;

const authDir = join(cfg.dataDir, "auth");
const dedupeFile = join(cfg.dataDir, "processed.json");

let sock: WASocket | undefined;
let processed: ProcessedIds;
let queue: Promise<void> = Promise.resolve();
let reconnectAttempt = 0;
let reconnectTimer: NodeJS.Timeout | undefined;
let pairingRequested = false;
let heartbeat: NodeJS.Timeout | undefined;

/** The linked number, only when Baileys exposes a phone JID (not a LID). */
function ownPhone(): string | undefined {
  const id = sock?.user?.id ?? "";
  if (!id.endsWith("@s.whatsapp.net")) return undefined;
  const user = id.split("@")[0]?.split(":")[0] ?? "";
  return /^\d{8,15}$/.test(user) ? `+${user}` : undefined;
}

/** Fire-and-forget connection report; the phone rides along only while open,
 *  the QR only while waiting for a scan. */
function report(status: WorkerStatus, qr?: string): void {
  void reportStatus(statusTarget, status, status === "connected" ? ownPhone() : null, qr);
}

function startHeartbeat(): void {
  clearInterval(heartbeat);
  heartbeat = setInterval(() => report("connected"), HEARTBEAT_MS);
  heartbeat.unref();
}

function stopHeartbeat(): void {
  clearInterval(heartbeat);
  heartbeat = undefined;
}

function enqueue(m: WAMessage): void {
  queue = queue
    .then(() => handleMessage(m))
    .catch((e) => logger.error({ err: e }, "message handling failed"));
}

async function handleMessage(m: WAMessage): Promise<void> {
  const id = m.key.id;
  if (!id || processed.has(id)) return;
  if (m.key.fromMe || !m.message) return;

  const jid = m.key.remoteJid ?? "";
  if (!isDirectChatJid(jid)) return;

  const parsed = parseMessage(m);
  if (parsed.kind === "skip") {
    logger.debug({ id, jid, reason: parsed.reason }, "skipping message");
    return;
  }

  const sender = senderIdentity(m);
  const meta = {
    messageId: id,
    senderName: sender.name,
    senderPhone: sender.phone,
  };

  let ok = false;
  if (parsed.kind === "text") {
    ok = await forwardText(target, { ...meta, text: parsed.text });
  } else {
    try {
      const buffer = await downloadMediaMessage(m, "buffer", {}, {
        logger,
        reuploadRequest: sock!.updateMediaMessage,
      });
      ok = await forwardMedia(target, {
        ...meta,
        kind: parsed.kind,
        bytes: new Uint8Array(buffer),
        mimetype: parsed.mimetype,
        caption: parsed.kind === "image" ? parsed.caption ?? undefined : undefined,
      });
    } catch (e) {
      logger.error({ err: e, id }, "media download failed (expired or unavailable)");
      return;
    }
  }

  if (ok) {
    await processed.add(id);
    logger.info({ id, kind: parsed.kind }, "capture forwarded");
  } else {
    logger.warn({ id }, "capture not forwarded; left unmarked for redelivery");
  }
}

function scheduleReconnect(): void {
  reconnectAttempt += 1;
  const delay = Math.min(60_000, 1000 * 2 ** (reconnectAttempt - 1));
  clearTimeout(reconnectTimer);
  logger.info({ delay }, "reconnecting to WhatsApp");
  reconnectTimer = setTimeout(() => {
    void start().catch((e) => {
      logger.error({ err: e }, "reconnect failed");
      scheduleReconnect();
    });
  }, delay);
}

async function start(): Promise<void> {
  const { state, saveCreds } = await useMultiFileAuthState(authDir);

  const socket = makeWASocket({
    auth: state,
    logger,
    // Don't change the Owner's presence from this background device.
    markOnlineOnConnect: false,
    syncFullHistory: false,
    shouldIgnoreJid: (jid) => isJidBroadcast(jid) || isJidNewsletter(jid),
  });
  sock = socket;

  socket.ev.on("creds.update", saveCreds);

  socket.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return; // history backfill, not new messages
    for (const m of messages) enqueue(m);
  });

  socket.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      report("qr_pending", qr);
      if (cfg.pairingPhone && !socket.authState.creds.registered && !pairingRequested) {
        pairingRequested = true;
        void socket
          .requestPairingCode(cfg.pairingPhone)
          .then((code) =>
            console.log(
              `\nWhatsApp pairing code: ${code}\n` +
                "Enter it on the phone: WhatsApp -> Linked devices -> Link with phone number.\n",
            ),
          )
          .catch((e) => {
            pairingRequested = false;
            logger.error({ err: e }, "pairing code request failed; scan the QR below instead");
            qrcode.generate(qr, { small: true });
          });
      } else if (!cfg.pairingPhone) {
        qrcode.generate(qr, { small: true });
      }
    }

    if (connection === "open") {
      reconnectAttempt = 0;
      pairingRequested = false;
      logger.info("WhatsApp connection open");
      report("connected");
      startHeartbeat();
    }

    if (connection === "close") {
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
        ?.output?.statusCode;
      const stop =
        code === DisconnectReason.loggedOut ||
        code === DisconnectReason.forbidden ||
        code === DisconnectReason.multideviceMismatch ||
        code === DisconnectReason.connectionReplaced;
      logger.warn({ code, stop }, "WhatsApp connection closed");
      stopHeartbeat();
      report(stop ? "logged_out" : "disconnected");
      if (stop) {
        logger.error(
          "Not reconnecting (logged out / forbidden / mismatched / replaced). " +
            "Re-link the device; delete the auth folder only if it was logged out.",
        );
      } else {
        scheduleReconnect();
      }
    }
  });
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    logger.info({ signal }, "shutting down");
    clearTimeout(reconnectTimer);
    void sock?.end(undefined).finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}

processed = await ProcessedIds.load(dedupeFile);
await start();
