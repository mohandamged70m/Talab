export interface IngestTarget {
  url: string;
  token: string;
}

export interface ForwardMeta {
  messageId?: string;
  senderName?: string;
  senderPhone?: string;
}

const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 60_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** POST with bounded retries. 2xx -> true; a non-retryable 4xx (bad payload,
 *  auth) -> false immediately; network/5xx/429 -> retry with backoff. */
async function postWithRetry(
  target: IngestTarget,
  label: string,
  build: () => RequestInit,
): Promise<boolean> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(target.url, { ...build(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      if (res.ok) return true;
      const body = (await res.text().catch(() => "")).slice(0, 300);
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable) {
        console.error(`[forward] ${label} rejected (${res.status}): ${body}`);
        return false;
      }
      console.error(`[forward] ${label} failed (${res.status}) attempt ${attempt}: ${body}`);
    } catch (e) {
      console.error(`[forward] ${label} network error attempt ${attempt}:`, e);
    }
    if (attempt < MAX_ATTEMPTS) await sleep(500 * 2 ** (attempt - 1));
  }
  return false;
}

export function forwardText(
  target: IngestTarget,
  payload: ForwardMeta & { text: string },
): Promise<boolean> {
  return postWithRetry(target, `text ${payload.messageId ?? ""}`, () => ({
    method: "POST",
    headers: {
      Authorization: `Bearer ${target.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      kind: "text",
      text: payload.text,
      senderName: payload.senderName,
      senderPhone: payload.senderPhone,
      messageId: payload.messageId,
    }),
  }));
}

export function forwardMedia(
  target: IngestTarget,
  payload: ForwardMeta & {
    kind: "image" | "audio";
    bytes: Uint8Array;
    mimetype: string;
    caption?: string;
  },
): Promise<boolean> {
  return postWithRetry(target, `${payload.kind} ${payload.messageId ?? ""}`, () => {
    const buffer = payload.bytes.buffer.slice(
      payload.bytes.byteOffset,
      payload.bytes.byteOffset + payload.bytes.byteLength,
    ) as ArrayBuffer;
    const form = new FormData();
    form.set("kind", payload.kind);
    form.set(
      "file",
      new Blob([buffer], { type: payload.mimetype }),
      payload.kind === "image" ? "image" : "audio",
    );
    if (payload.caption) form.set("caption", payload.caption);
    if (payload.senderName) form.set("senderName", payload.senderName);
    if (payload.senderPhone) form.set("senderPhone", payload.senderPhone);
    if (payload.messageId) form.set("messageId", payload.messageId);
    return {
      method: "POST",
      headers: { Authorization: `Bearer ${target.token}` },
      body: form,
    };
  });
}
