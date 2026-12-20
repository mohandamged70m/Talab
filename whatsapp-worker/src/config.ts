export interface Config {
  ingestUrl: string;
  ingestToken: string;
  statusUrl: string;
  dataDir: string;
  pairingPhone: string | null;
  logLevel: string;
}

/** The connection-status endpoint sits next to the ingest one. Exported for
 *  tests; TALAB_STATUS_URL overrides it when the web app is behind a path
 *  alias. */
export function statusUrlFor(ingestUrl: string): string {
  const url = new URL(ingestUrl);
  url.pathname = url.pathname.replace(/\/+$/, "") + "/status";
  return url.toString();
}

/** Read and validate the worker environment. Throws with a readable message
 *  instead of failing later on a half-configured deploy. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const ingestUrl = env.TALAB_INGEST_URL?.trim();
  const ingestToken = env.TALAB_INGEST_TOKEN?.trim();
  if (!ingestUrl) {
    throw new Error("TALAB_INGEST_URL is required (e.g. https://app.talab.app/api/ingest/whatsapp)");
  }
  if (!ingestToken) throw new Error("TALAB_INGEST_TOKEN is required");
  try {
    new URL(ingestUrl);
  } catch {
    throw new Error("TALAB_INGEST_URL must be an absolute http(s) URL");
  }

  const pairingPhone = env.WA_PAIRING_PHONE?.replace(/\D/g, "") || null;

  return {
    ingestUrl,
    ingestToken,
    statusUrl: env.TALAB_STATUS_URL?.trim() || statusUrlFor(ingestUrl),
    dataDir: env.WA_DATA_DIR?.trim() || "./data",
    pairingPhone,
    logLevel: env.LOG_LEVEL?.trim() || "info",
  };
}
