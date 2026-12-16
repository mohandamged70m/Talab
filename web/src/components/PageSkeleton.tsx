import { getDictionary, getLocale } from "@/lib/i18n";

/**
 * Shared Suspense fallback for pages that had none (blank flash on every
 * navigation). Shapes mirror the final layouts: heading bar, then
 * form/list/detail blocks at the same widths those pages use.
 * Server component: reads the locale cookie for its status text.
 */
export default async function PageSkeleton({
  variant = "list",
}: {
  variant?: "list" | "form" | "detail";
}) {
  const t = getDictionary(await getLocale());
  return (
    <main aria-busy="true" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6\">
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-reduce:animate-none">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-muted" />
        {variant === "form" && (
          <div className="flex w-full max-w-xl flex-col gap-4">
            <div className="h-6 w-32 animate-pulse rounded-lg bg-muted" />
            <div className="h-32 animate-pulse rounded-2xl bg-muted" />
            <div className="h-14 animate-pulse rounded-full bg-muted" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-28 animate-pulse rounded-2xl bg-muted" />
              <div className="h-28 animate-pulse rounded-2xl bg-muted" />
            </div>
          </div>
        )}
        {variant === "list" && (
          <div className="flex flex-col gap-3">
            <div className="h-12 animate-pulse rounded-xl bg-muted" />
            <div className="h-28 animate-pulse rounded-2xl bg-muted" />
            <div className="h-28 animate-pulse rounded-2xl bg-muted" />
            <div className="h-28 animate-pulse rounded-2xl bg-muted" />
          </div>
        )}
        {variant === "detail" && (
          <div className="flex flex-col gap-4">
            <div className="h-24 animate-pulse rounded-2xl bg-muted" />
            <div className="h-40 animate-pulse rounded-2xl bg-muted" />
            <div className="h-32 animate-pulse rounded-2xl bg-muted" />
          </div>
        )}
      </div>
    </main>
  );
}
