"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { notifyDraftsChanged } from "./use-pending-drafts";

/**
 * Polls the newest pending draft and announces one that appeared while the
 * app is open: a two-tone chime, an in-app toast with a link, and a system
 * notification when the browser already allows it. Drafts (not orders) are
 * the incoming work: a WhatsApp message becomes a capture awaiting review.
 * The last seen id lives in localStorage so a reload does not replay it.
 */

const STORAGE_KEY = "talab:lastSeenCaptureId";
const POLL_MS = 20_000;

interface LatestCapture {
  id: string;
  createdAt: string;
  customerName: string | null;
}

/** Two rising sine notes; no audio asset needed. The context can only start
 *  after a user gesture, which browsers require, so it is created there. */
function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlock = () => {
      if (!ctxRef.current) {
        const Ctx = window.AudioContext;
        if (Ctx) ctxRef.current = new Ctx();
      }
      void ctxRef.current?.resume();
      // Ask once, from a gesture (browsers reject it otherwise), so a new
      // order can also surface as a system notification.
      if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const at = start + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.3);
    });
  }, []);
}

export function NewOrderNotifier({
  labels,
}: {
  labels: { title: string; from: string; view: string };
}) {
  const router = useRouter();
  const chime = useChime();
  const lastSeen = useRef<string | null>(null);

  useEffect(() => {
    lastSeen.current = window.localStorage.getItem(STORAGE_KEY);
    let cancelled = false;

    const check = async () => {
      try {
        const res = await fetch("/api/inbox/latest", { cache: "no-store" });
        if (!res.ok) return;
        const { latest } = (await res.json()) as { latest: LatestCapture | null };
        if (cancelled || !latest || latest.id === lastSeen.current) return;
        const previous = lastSeen.current;
        lastSeen.current = latest.id;
        window.localStorage.setItem(STORAGE_KEY, latest.id);
        // First observation ever just records the baseline.
        if (!previous) return;

        chime();
        notifyDraftsChanged();
        const description = latest.customerName
          ? `${labels.from} ${latest.customerName}`
          : undefined;
        toast(labels.title, {
          description,
          duration: 15_000,
          action: {
            label: labels.view,
            onClick: () => router.push(`/inbox/${latest.id}/review`),
          },
        });
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            const note = new Notification(labels.title, { body: description, tag: latest.id });
            note.onclick = () => {
              window.focus();
              router.push(`/inbox/${latest.id}/review`);
            };
          } catch {
            // Some mobile browsers only allow notifications via a service
            // worker; the toast and chime still fire.
          }
        }
      } catch {
        // Offline or signed out: try again on the next tick.
      }
    };

    void check();
    const id = window.setInterval(check, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [chime, labels.from, labels.title, labels.view, router]);

  return null;
}
