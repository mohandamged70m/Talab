"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { MissingIcon } from "@/components/icons";
import { primaryCtaCls, secondaryCtaCls } from "@/components/ui/button";
import { getDictionary, isLocale, type Locale } from "@/lib/dictionary";

const noopSubscribe = () => () => {};
const getServerLocale = (): Locale => "ar";
function getDocumentLocale(): Locale {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : "ar";
}

/**
 * Route-level error boundary: keeps the app shell (sidebar/header/dock)
 * and offers retry + a safe way home instead of a raw stack/blank page.
 * Locale comes from <html lang> set by the server root layout.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const locale = useSyncExternalStore(
    noopSubscribe,
    getDocumentLocale,
    getServerLocale,
  );

  useEffect(() => {
    console.error(error);
  }, [error]);

  const t = getDictionary(locale);
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center sm:p-8">
      <span
        aria-hidden="true"
        className="grid size-14 place-items-center rounded-full bg-danger-soft text-danger"
      >
        <MissingIcon className="size-7" />
      </span>
      <h1 className="text-2xl font-bold sm:text-3xl">{t.error.title}</h1>
      <p className="max-w-md leading-7 text-muted-foreground">{t.error.body}</p>
      <div className="mt-2 flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
        <button type="button" onClick={() => retry()} className={primaryCtaCls}>
          {t.error.retry}
        </button>
        <Link href="/" className={secondaryCtaCls}>
          {t.error.home}
        </Link>
      </div>
    </main>
  );
}
