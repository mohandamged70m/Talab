import Link from "next/link";
import type { Metadata } from "next";
import { MissingIcon } from "@/components/icons";
import { primaryCtaCls, secondaryCtaCls } from "@/components/ui/button";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.notFound.title };
}

/** Localized 404 inside the app shell, replacing Next's bare default page. */
export default async function NotFound() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center sm:p-8">
      <span
        aria-hidden="true"
        className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground"
      >
        <MissingIcon className="size-7" />
      </span>
      <p aria-hidden="true" className="text-sm font-bold tabular-nums text-accent">
        404
      </p>
      <h1 className="text-2xl font-bold sm:text-3xl">{t.notFound.title}</h1>
      <p className="max-w-md leading-7 text-muted-foreground">{t.notFound.body}</p>
      <div className="mt-2 flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/" className={primaryCtaCls}>
          {t.notFound.home}
        </Link>
        <Link href="/capture" className={secondaryCtaCls}>
          {t.notFound.capture}
        </Link>
      </div>
    </main>
  );
}
