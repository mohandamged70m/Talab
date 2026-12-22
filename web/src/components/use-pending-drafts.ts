"use client";

import { useEffect, useState } from "react";

const POLL_MS = 60_000;

/** Fired after any action that changes the pending-draft count. */
export const DRAFTS_CHANGED_EVENT = "talab:drafts-changed";

export function notifyDraftsChanged() {
  window.dispatchEvent(new Event(DRAFTS_CHANGED_EVENT));
}

/**
 * Live number of drafts awaiting review, for the nav badges. Refetches on a
 * timer, when the tab becomes visible, on route changes (refreshKey) and
 * whenever a draft action calls notifyDraftsChanged(). Keeps the last value
 * on failure (offline or signed out) so the badge does not flicker.
 */
export function usePendingDraftsCount(refreshKey?: string | null): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/inbox/count", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { count?: unknown };
        if (!cancelled && typeof data.count === "number") setCount(data.count);
      } catch {
        // Offline: keep the last known count.
      }
    };
    void load();
    const id = window.setInterval(load, POLL_MS);
    const onChanged = () => void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener(DRAFTS_CHANGED_EVENT, onChanged);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener(DRAFTS_CHANGED_EVENT, onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshKey]);

  return count;
}
