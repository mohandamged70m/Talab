export type WorkerStatus = "connected" | "qr_pending" | "disconnected" | "logged_out";

export interface StatusTarget {
  url: string;
  token: string;
}

const TIMEOUT_MS = 10_000;

/** Best-effort connection report to the web app (POST .../whatsapp/status).
 *  Never throws: a failed heartbeat must not disturb the WhatsApp socket. */
export async function reportStatus(
  target: StatusTarget,
  status: WorkerStatus,
  phone?: string | null,
): Promise<void> {
  try {
    const res = await fetch(target.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${target.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status, ...(phone ? { phone } : {}) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error(`[status] ${status} rejected (${res.status})`);
  } catch (e) {
    console.error(`[status] ${status} report failed:`, e);
  }
}
