"use client";

/**
 * Capture composer: one input mode at a time behind a segmented control —
 * paste text, upload a screenshot, or record/upload voice — with the
 * primary action pinned above the mobile dock. Files are previewed
 * (name + size, or image/audio player) before anything is uploaded.
 * Images and audio can also be pasted or dropped anywhere on the page.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { localizedError } from "@/lib/error-messages";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatCount, intlLocale } from "@/lib/format";
import { mediaKindOf, validateMedia } from "@/lib/media";
import {
  AttachIcon,
  CameraIcon,
  CheckIcon,
  ClipboardIcon,
  MicIcon,
  MissingIcon,
  OrdersIcon,
  SampleIcon,
  SendIcon,
} from "./icons";
import { errorNoticeCls, warnNoticeCls } from "./ui";
import { buttonCls } from "./ui/button";

/** Stable subscribe for the recorder-support feature probe. */
const noopSubscribe = () => () => {};
const getRecSupported = () =>
  typeof window !== "undefined" &&
  "MediaRecorder" in window &&
  Boolean(navigator.mediaDevices?.getUserMedia);
const getServerFalse = () => false;

/** Max rendered height of the growing textarea (matches max-h-44). */
const TEXTAREA_MAX_PX = 176;

/** First image/audio file carried by a clipboard payload, if any. */
function clipboardMediaFile(data: DataTransfer | null): File | null {
  if (!data) return null;
  for (const file of Array.from(data.files ?? [])) {
    if (mediaKindOf(file.type)) return file;
  }
  for (const entry of Array.from(data.items ?? [])) {
    if (entry.kind !== "file") continue;
    const file = entry.getAsFile();
    if (file && mediaKindOf(file.type)) return file;
  }
  return null;
}

interface IngestResponse {
  captureId?: string;
  error?: string;
  message?: string;
}

interface SelectedFile {
  file: File;
  previewUrl: string | null;
}

type Mode = "text" | "image" | "audio";

const zoneCls =
  "flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-border bg-background p-4 text-center transition-colors duration-150 hover:border-accent focus-within:ring-2 focus-within:ring-accent motion-reduce:transition-none";

/** ChatGPT-style round send button in the composer toolbar. */
const sendBtnCls =
  "grid size-11 shrink-0 place-items-center rounded-full transition duration-150 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed";

/**
 * Recording clock in its own component so the 500ms tick re-renders
 * only these digits, not the whole capture tree. Mounts when recording
 * starts, so mount time is the start time.
 */
function RecClock({ label }: { label: string }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const id = setInterval(
      () => setSecs(Math.floor((Date.now() - startedAt) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, []);
  const clock = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <span className="text-lg font-bold tabular-nums">
      <span className="sr-only">{label}: </span>
      {clock}
    </span>
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className="size-5 animate-spin motion-reduce:animate-none"
    >
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

export default function CaptureForm({
  initialText = "",
  locale,
  t,
}: {
  initialText?: string;
  locale: Locale;
  // Only the slices this component renders (pages slice server-side so
  // the full dictionary is not serialized for one form).
  t: Pick<Dictionary, "capture" | "reviewForm" | "connectionError">;
}) {
  const c = t.capture;
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageSel, setImageSel] = useState<SelectedFile | null>(null);
  const [audioSel, setAudioSel] = useState<SelectedFile | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // Voice recorder state. Support is read via useSyncExternalStore so the
  // server render (false) and first client render agree, then it flips.
  const recSupported = useSyncExternalStore(
    noopSubscribe,
    getRecSupported,
    getServerFalse,
  );
  const [recording, setRecording] = useState(false);
  const recRef = useRef<{
    stream: MediaStream | null;
    recorder: MediaRecorder | null;
    chunks: Blob[];
  }>({ stream: null, recorder: null, chunks: [] });

  const textRef = useRef<HTMLTextAreaElement | null>(null);
  // Guards against a fast double tap / double Enter firing two ingests
  // (each one calls the AI extractor).
  const inflightRef = useRef(false);

  // ChatGPT habit, tuned for phones: focus the composer on desktop
  // (fine pointer) but never pop the keyboard unasked on touch.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) textRef.current?.focus();
  }, []);

  // Grow the textarea with the pasted chat (up to the CSS max-height,
  // then it scrolls). Measures wrapped lines too, unlike a line counter.
  // Typing inside the current height is the common case: skip the
  // write-measure-write cycle unless the content no longer fits (grow)
  // or the text got shorter (shrink).
  const lastTextLen = useRef(0);
  useEffect(() => {
    if (mode !== "text") return;
    const el = textRef.current;
    if (!el) return;
    const shrank = text.length < lastTextLen.current;
    lastTextLen.current = text.length;
    if (!shrank && el.scrollHeight <= el.clientHeight) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, TEXTAREA_MAX_PX);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > TEXTAREA_MAX_PX ? "auto" : "hidden";
  }, [text, mode]);

  // Revoke preview URLs on unmount (latest selections via ref, so the
  // cleanup never closes over the initial null state).
  const selRef = useRef({ imageSel, audioSel });
  useEffect(() => {
    selRef.current = { imageSel, audioSel };
  }, [imageSel, audioSel]);
  useEffect(() => {
    return () => {
      for (const sel of [selRef.current.imageSel, selRef.current.audioSel]) {
        if (sel?.previewUrl) URL.revokeObjectURL(sel.previewUrl);
      }
      recRef.current.stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  function formatSize(bytes: number): string {
    const units = locale === "ar" ? ["بايت", "ك.ب", "م.ب"] : ["B", "KB", "MB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    const num = new Intl.NumberFormat(intlLocale(locale), {
      maximumFractionDigits: unit === 0 ? 0 : 1,
    }).format(value);
    return `${num} ${units[unit]}`;
  }

  /** Downscale/compress a large photo before upload so weak mobile data and
 *  the server/Gemini payload limits are not hit. Falls back to the original
 *  file if the browser cannot decode/encode it. */
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 800 * 1024) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode_failed"));
      el.src = url;
    });
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function pick(kind: "image" | "audio", file: File | null) {
    if (!file) return;
    setError(null);
    if (mediaKindOf(file.type) !== kind) {
      setError(localizedError("unsupported_media_type", undefined, locale));
      return;
    }
    const invalid = validateMedia(file.type, file.size);
    if (invalid) {
      setError(localizedError(invalid, undefined, locale));
      return;
    }
    const next: SelectedFile = {
      file,
      previewUrl: URL.createObjectURL(file),
    };
    if (kind === "image") {
      if (imageSel?.previewUrl) URL.revokeObjectURL(imageSel.previewUrl);
      setImageSel(next);
    } else {
      if (audioSel?.previewUrl) URL.revokeObjectURL(audioSel.previewUrl);
      setAudioSel(next);
    }
  }

  function clearSel(kind: "image" | "audio") {
    if (kind === "image") {
      if (imageSel?.previewUrl) URL.revokeObjectURL(imageSel.previewUrl);
      setImageSel(null);
    } else {
      if (audioSel?.previewUrl) URL.revokeObjectURL(audioSel.previewUrl);
      setAudioSel(null);
    }
    setError(null);
  }

  async function uploadFile(file: File) {
    if (inflightRef.current) return;
    inflightRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const toUpload = file.type.startsWith("image/") ? await compressImage(file) : file;
      const invalid = validateMedia(toUpload.type, toUpload.size);
      if (invalid) {
        setError(localizedError(invalid, undefined, locale));
        return;
      }
      const form = new FormData();
      form.append("file", toUpload);
      const res = await fetch("/api/ingest", { method: "POST", body: form });
      const data = (await res.json()) as IngestResponse;
      if (!res.ok || !data.captureId) {
        setError(localizedError(data.error, res.status, locale));
        return;
      }
      router.push(`/inbox/${data.captureId}/review`);
    } catch {
      setError(t.connectionError);
    } finally {
      inflightRef.current = false;
      setBusy(false);
    }
  }

  async function submitText() {
    if (inflightRef.current) return;
    if (!text.trim()) {
      setError(localizedError("text_required", undefined, locale));
      document.getElementById("order-text")?.focus();
      return;
    }
    inflightRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, source: initialText ? "share_target" : "text" }),
      });
      const data = (await res.json()) as IngestResponse;
      if (!res.ok || !data.captureId) {
        setError(localizedError(data.error, res.status, locale));
        document.getElementById("order-text")?.focus();
        return;
      }
      router.push(`/inbox/${data.captureId}/review`);
    } catch {
      setError(t.connectionError);
      document.getElementById("order-text")?.focus();
    } finally {
      inflightRef.current = false;
      setBusy(false);
    }
  }

  function handlePrimary() {
    if (mode === "text") void submitText();
    else if (mode === "image" && imageSel) void uploadFile(imageSel.file);
    else if (mode === "audio" && audioSel) void uploadFile(audioSel.file);
  }

  async function handlePaste() {
    setError(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        document.getElementById("order-text")?.focus();
      }
    } catch {
      setError(c.pasteFailed);
    }
  }

  function switchMode(next: Mode) {
    if (recording) stopRecording();
    setMode(next);
    setError(null);
  }

  /** Put a media file into the matching mode (from picker, paste or drop). */
  function acceptMedia(file: File) {
    const kind = mediaKindOf(file.type);
    if (!kind) {
      setError(localizedError("unsupported_media_type", undefined, locale));
      return;
    }
    if (mode !== kind) switchMode(kind);
    pick(kind, file);
  }

  // Copying a screenshot and pasting it into the composer should capture
  // it as an image, not look like a no-op. Text pastes behave as usual.
  function onTextPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (busy) return;
    const file = clipboardMediaFile(e.clipboardData);
    if (!file) return;
    e.preventDefault();
    acceptMedia(file);
  }

  // Drag & drop works anywhere over the capture column — not just the
  // drop zone — so dropping a screenshot into the text composer just works.
  function hasFiles(e: React.DragEvent) {
    return Array.from(e.dataTransfer.types ?? []).includes("Files");
  }

  function onDragOverRoot(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (!busy) setDragOver(true);
  }

  function onDragLeaveRoot(e: React.DragEvent) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
  }

  function onDropRoot(e: React.DragEvent) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setDragOver(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) acceptMedia(file);
  }

  async function startRecording() {
    setError(null);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Lower bitrate keeps voice notes small on weak mobile data.
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      recRef.current = { stream, recorder, chunks: [] };
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recRef.current.chunks.push(e.data);
      };
      recorder.onstop = () => {
        const { stream: s, chunks, recorder: r } = recRef.current;
        s?.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        const type = r?.mimeType || "audio/webm";
        const ext = type.split("/")[1]?.split(";")[0] || "webm";
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) {
          // Stopped before any audio arrived — don't queue an empty file.
          setError(c.recordingFailed);
          return;
        }
        pick("audio", new File([blob], `voice-note.${ext}`, { type }));
      };
      recorder.start();
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((tr) => tr.stop());
      setError(c.recordingFailed);
    }
  }

  function stopRecording() {
    if (recRef.current.recorder?.state === "recording") {
      recRef.current.recorder.stop();
    }
  }

  const errorId = error ? "capture-error" : undefined;
  const steps = [
    { label: c.stepCapture, short: c.stepCaptureShort },
    { label: c.stepExtract, short: c.stepExtractShort },
    { label: c.stepReview, short: c.stepReviewShort },
  ];
  const modes: Array<{ id: Mode; label: string; Icon: typeof CameraIcon }> = [
    { id: "text", label: c.modeText, Icon: OrdersIcon },
    { id: "image", label: c.modeImage, Icon: CameraIcon },
    { id: "audio", label: c.modeAudio, Icon: MicIcon },
  ];
  const canSubmit =
    !busy &&
    ((mode === "text" && text.trim().length > 0) ||
      (mode === "image" && imageSel !== null) ||
      (mode === "audio" && audioSel !== null));
  const hint = busy
    ? c.processingHint
    : mode === "text"
      ? text.trim()
        ? c.extractHintIdle
        : c.textEmptyHint
      : mode === "image"
        ? imageSel
          ? c.extractHintIdle
          : c.imageEmptyHint
        : audioSel
          ? c.extractHintIdle
          : c.audioEmptyHint;
  // (Recording clock lives in <RecClock/> so its tick stays local.)

  const hasContent =
    mode === "text"
      ? text.trim().length > 0
      : mode === "image"
        ? imageSel !== null
        : audioSel !== null;
  const showEmpty = !hasContent && !busy;

  const fileRow = (
    sel: SelectedFile,
    kind: "image" | "audio",
    changeInputId: string,
  ) => (
    // focus-within ring: the change-file input is sr-only, so this box
    // is its visible focus indicator.
    <div className="-mx-1 -my-1 flex items-center gap-3 rounded-xl px-1 py-1 transition-shadow duration-150 focus-within:ring-2 focus-within:ring-accent motion-reduce:transition-none">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold" title={sel.file.name}>
          {sel.file.name}
        </span>
        <span className="block text-sm tabular-nums text-muted-foreground">{formatSize(sel.file.size)}</span>
      </span>
      <label
        htmlFor={changeInputId}
        className={buttonCls({ variant: "outline", size: "sm" }, "shrink-0 px-3")}
      >
        {c.changeFile}
      </label>
      <button
        type="button"
        onClick={() => clearSel(kind)}
        disabled={busy}
        aria-label={`${c.removeFile}: ${sel.file.name}`}
        className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full text-danger transition-colors duration-150 hover:bg-danger-soft disabled:opacity-50 motion-reduce:transition-none"
      >
        <MissingIcon className="size-5" />
      </button>
    </div>
  );

  const assistantAvatar = (
    <span
      aria-hidden="true"
      className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"
    >
      <CheckIcon className="size-4" />
    </span>
  );

  const suggestionCls =
    "inline-flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-start text-sm font-semibold leading-snug text-muted-foreground transition duration-150 hover:border-accent hover:text-accent active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 sm:min-h-14 sm:gap-2.5 sm:px-4 sm:text-base motion-reduce:transition-none motion-reduce:active:scale-100";

  function trySample() {
    if (recording) stopRecording();
    setMode("text");
    setError(null);
    setText(c.sampleText);
    // Let React commit the textarea, then put the caret at the end so the
    // owner can tweak the sample and hit send.
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  return (
    <div
      className="flex min-h-0 w-full flex-1 flex-col gap-4"
      onDragOver={onDragOverRoot}
      onDragLeave={onDragLeaveRoot}
      onDrop={onDropRoot}
    >
      {/* Real sequence: capture -> extract -> review. Step 1 is current. */}
      <ol aria-label={c.stepsAria} className="mx-auto flex w-full max-w-2xl items-center gap-2 text-xs sm:text-sm">
        {steps.map(({ label, short }, i) => (
          <li
            key={label}
            aria-current={i === 0 ? "step" : undefined}
            className={`flex min-w-0 items-center gap-2 ${i < steps.length - 1 ? "flex-1" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${
                i === 0 ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {formatCount(i + 1, locale)}
            </span>
            <span className={`truncate ${i === 0 ? "font-bold" : "text-muted-foreground"}`}>
              <span className="md:hidden">{short}</span>
              <span className="hidden md:inline">{label}</span>
            </span>
            {i < steps.length - 1 && <span aria-hidden="true" className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {initialText && (
        <p className={`${warnNoticeCls} text-sm`}>
          {c.sharedNote}
        </p>
      )}

      {/* Chat thread: the Inbox Item is previewed as the owner's bubble,
          Talab answers as the assistant. A draft still goes to Review
          before anything is saved as an Order. It scrolls itself when a
          small phone / large text can't fit the thread above the composer. */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
        {showEmpty && (
          <div className="animate-rise my-auto flex flex-col items-center gap-2.5 px-2 py-1 text-center sm:gap-4 sm:py-8">
            <p
              className={`font-bold sm:text-4xl ${
                locale === "en" ? "text-2xl min-[380px]:text-3xl" : "text-3xl"
              }`}
            >
              {c.chatGreeting}
            </p>
            <p className="max-w-md leading-6 text-muted-foreground sm:leading-7">{c.subtitle}</p>
            {/* Shortcuts are text-capture aids; image/voice already have
                their own composer zone and mode tab, so don't repeat them. */}
            {mode === "text" && (
              <div className="grid w-full max-w-md grid-cols-2 gap-2">
                <button type="button" className={suggestionCls} disabled={busy} onClick={() => void handlePaste()}>
                  <ClipboardIcon className="size-5 shrink-0" />
                  {c.paste}
                </button>
                <button type="button" className={suggestionCls} disabled={busy} onClick={trySample}>
                  <SampleIcon className="size-5 shrink-0" />
                  {c.sample}
                </button>
                <button type="button" className={suggestionCls} disabled={busy} onClick={() => switchMode("image")}>
                  <CameraIcon className="size-5 shrink-0" />
                  {c.modeImage}
                </button>
                <button type="button" className={suggestionCls} disabled={busy} onClick={() => switchMode("audio")}>
                  <MicIcon className="size-5 shrink-0" />
                  {c.modeAudio}
                </button>
              </div>
            )}
          </div>
        )}

        {hasContent && (
          <>
            {/* Owner bubble: live preview of the pasted chat / attachment. */}
            <div className="animate-rise flex flex-col items-end gap-1">
              <p className="text-xs font-bold text-muted-foreground">{c.youLabel}</p>
              <div className="max-w-[85%] rounded-3xl rounded-se-md bg-muted px-4 py-3 sm:max-w-[75%]">
                {mode === "text" && (
                  <p tabIndex={0} className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words">{text}</p>
                )}
                {mode === "image" && imageSel?.previewUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageSel.previewUrl}
                    alt={`${c.fileSelected}: ${imageSel.file.name}`}
                    width={640}
                    height={480}
                    className="max-h-56 w-full rounded-2xl object-contain"
                  />
                )}
                {mode === "audio" && audioSel?.previewUrl && (
                  <audio controls src={audioSel.previewUrl} className="w-full min-w-56 max-w-full" aria-label={`${c.fileSelected}: ${audioSel.file.name}`} />
                )}
              </div>
            </div>

            {/* Talab bubble: receipt + what extraction will pull out. */}
            <div className="animate-rise flex items-start gap-2.5" aria-live="polite">
              {assistantAvatar}
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="mb-1 text-sm font-bold">
                  <span lang="ar" translate="no">طلب</span>{" "}
                  <span translate="no" className="font-semibold text-muted-foreground">Talab</span>
                </p>
                {busy ? (
                  <p className="flex items-center gap-2" role="status">
                    <span aria-hidden="true" className="flex gap-1">
                      <span className="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
                      <span className="size-2 animate-pulse rounded-full bg-accent [animation-delay:150ms] motion-reduce:animate-none" />
                      <span className="size-2 animate-pulse rounded-full bg-accent [animation-delay:300ms] motion-reduce:animate-none" />
                    </span>
                    <span className="text-muted-foreground">{c.extracting}</span>
                  </p>
                ) : (
                  <>
                    <p className="leading-7">{c.assistantReady}</p>
                    <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-hidden="true">
                      {[
                        t.reviewForm.fields.customer_name,
                        t.reviewForm.fields.phone,
                        t.reviewForm.fields.items,
                        t.reviewForm.fields.address,
                      ].map((label) => (
                        <li
                          key={label}
                          className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent"
                        >
                          <CheckIcon className="size-3.5" />
                          {label}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </>
        )}

      </div>

      {/* Errors live outside the scrolling thread so they're always visible
          above the composer, even on a cramped screen. */}
      {error && (
        <p id={errorId} role="alert" className={`${errorNoticeCls} shrink-0`}>
          {error}
        </p>
      )}

      {/* Composer docked above the mobile dock, ChatGPT-style: input on
          top, attach/mode tools and the round send button in the toolbar. */}
      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 shrink-0 lg:bottom-6">
        <div
          className={`rounded-[26px] border bg-card p-2 shadow-lift transition-[border-color,box-shadow] duration-150 focus-within:border-accent motion-reduce:transition-none sm:p-2.5 ${
            dragOver ? "border-accent bg-accent-soft/40" : "border-border"
          }`}
        >
          {mode === "text" && (
            <>
              <label htmlFor="order-text" className="sr-only">
                {c.label}
              </label>
              <textarea
                ref={textRef}
                id="order-text"
                name="order_text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onPaste={onTextPaste}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && canSubmit) {
                    e.preventDefault();
                    handlePrimary();
                  }
                }}
                rows={2}
                required
                autoComplete="off"
                disabled={busy}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `capture-hint ${errorId}` : "capture-hint"}
                placeholder={c.placeholder}
                className="block max-h-44 min-h-16 w-full resize-none overflow-y-hidden border-0 bg-transparent p-2 text-base placeholder:text-muted-foreground sm:min-h-20 sm:text-lg"
              />
            </>
          )}

          {mode === "image" && (
            <div className="flex flex-col gap-2 p-1">
              {/* One file input per mode; the wrapper's focus-within ring
                  is its visible keyboard indicator (input is sr-only). */}
              <div className="rounded-2xl transition-shadow duration-150 focus-within:ring-2 focus-within:ring-accent motion-reduce:transition-none">
                <input
                  id="change-image-input"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    pick("image", e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                  aria-label={imageSel ? c.changeFile : c.uploadScreenshot}
                />
                {imageSel ? (
                  fileRow(imageSel, "image", "change-image-input")
                ) : (
                  <label
                    htmlFor="change-image-input"
                    className={`${zoneCls} ${dragOver ? "border-accent bg-muted" : ""}`}
                  >
                    <AttachIcon className="size-9 text-accent" />
                    <span className="text-base font-semibold sm:text-lg">{c.zoneImageTitle}</span>
                    <span className="text-sm text-muted-foreground">
                      {c.uploadScreenshot} · {c.zoneImageHint}
                    </span>
                  </label>
                )}
              </div>
              <p aria-live="polite" className="sr-only">
                {imageSel ? `${c.fileSelected}: ${imageSel.file.name}` : ""}
              </p>
            </div>
          )}

          {mode === "audio" && (
            <div className="flex flex-col gap-2 p-1">
              {recSupported && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => (recording ? stopRecording() : void startRecording())}
                    disabled={busy}
                    aria-label={recording ? c.stopRecording : c.record}
                    className={`inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold transition-colors duration-150 disabled:opacity-50 motion-reduce:transition-none ${
                      recording
                        ? "bg-danger text-danger-foreground hover:bg-danger-hover"
                        : "bg-accent text-accent-foreground hover:bg-accent-hover"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2.5 rounded-full bg-current ${recording ? "animate-pulse motion-reduce:animate-none" : ""}`}
                    />
                    {recording ? c.stopRecording : c.record}
                  </button>
                  {recording && <RecClock label={c.recording} />}
                </div>
              )}
              <div className="rounded-2xl transition-shadow duration-150 focus-within:ring-2 focus-within:ring-accent motion-reduce:transition-none">
                <input
                  id="change-audio-input"
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    pick("audio", e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                  aria-label={audioSel ? c.changeFile : c.uploadAudio}
                />
                {audioSel ? (
                  fileRow(audioSel, "audio", "change-audio-input")
                ) : (
                  <label
                    htmlFor="change-audio-input"
                    className={`${zoneCls} ${dragOver ? "border-accent bg-muted" : ""}`}
                  >
                    <MicIcon className="size-9 text-accent" />
                    <span className="text-base font-semibold sm:text-lg">{c.zoneAudioTitle}</span>
                    <span className="text-sm text-muted-foreground">{c.zoneAudioHint}</span>
                  </label>
                )}
              </div>
              <p aria-live="polite" className="sr-only">
                {audioSel ? `${c.fileSelected}: ${audioSel.file.name}` : ""}
              </p>
            </div>
          )}

          {/* Toolbar: paste + mode switch (attach tools) + round send.
              Wraps instead of clipping at 320px / 200% zoom. */}
          <div className="flex flex-wrap items-center gap-1 px-1 pt-1.5">
            {mode === "text" && (
              <button
                type="button"
                onClick={() => void handlePaste()}
                disabled={busy}
                aria-label={c.paste}
                title={c.paste}
                className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-accent disabled:opacity-50 motion-reduce:transition-none"
              >
                <ClipboardIcon className="size-5" />
              </button>
            )}
            <div role="group" aria-label={c.modeAria} className="flex items-center gap-1">
              {modes.map(({ id, label, Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => switchMode(id)}
                    aria-label={label}
                    title={label}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-bold transition-colors duration-150 motion-reduce:transition-none disabled:opacity-50 sm:px-3 ${
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-5 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
            <span className="ms-auto flex items-center gap-2">
              <span className="hidden text-xs text-muted-foreground lg:inline" aria-hidden="true">
                {c.composerHint}
              </span>
              {mode === "text" && text && (
                <>
                  <span className="hidden text-xs tabular-nums text-muted-foreground min-[420px]:inline">
                    <span className="sr-only">{c.charsSuffix}: </span>
                    {formatCount(text.length, locale)} {c.charsSuffix}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      setError(null);
                      textRef.current?.focus();
                    }}
                    disabled={busy}
                    aria-label={c.clearText}
                    className="grid min-h-11 min-w-11 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground disabled:opacity-50 motion-reduce:transition-none"
                  >
                    <MissingIcon className="size-5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handlePrimary}
                disabled={!canSubmit}
                aria-label={busy ? c.extracting : c.sendAria}
                aria-describedby="capture-hint"
                className={`${sendBtnCls} ${
                  canSubmit
                    ? "bg-accent text-accent-foreground hover:bg-accent-hover"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {busy ? <Spinner /> : <SendIcon className="size-5" />}
                <span className="sr-only">{busy ? c.extracting : c.extract}</span>
              </button>
            </span>
          </div>
        </div>
        <p id="capture-hint" className="pt-2 text-center text-xs text-muted-foreground sm:text-sm">
          {hint}
        </p>
      </div>
    </div>
  );
}
