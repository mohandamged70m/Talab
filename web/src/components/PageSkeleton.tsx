import { getDictionary, getLocale } from "@/lib/i18n";

/**
 * Shared Suspense fallback for pages that had none (blank flash on every
 * navigation). Shapes mirror the final layouts: heading bar, then
 * form/list/detail blocks at the same widths those pages use.
 * Server component: reads the locale cookie for its status text.
 */
export default async function PageSkeleton({
  variant = "list",
  narrow = false,
}: {
  variant?: "list" | "form" | "detail";
  /** Match detail pages, which render at max-w-2xl instead of 3xl. */
  narrow?: boolean;
}) {
  const t = getDictionary(await getLocale());
  return (
    <main
      aria-busy="true"
      className={`mx-auto flex w-full ${narrow ? "max-w-2xl" : "max-w-3xl"} flex-col gap-6 px-4 py-6 sm:p-6`}
    >
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-reduce:animate-none">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-muted" />
        {variant === "form" && (
          <div className="flex w-full flex-col items-center gap-5 py-8">
            <div className="h-10 w-64 max-w-full animate-pulse rounded-xl bg-muted" />
            <div className="h-6 w-80 max-w-full animate-pulse rounded-lg bg-muted" />
            <div className="grid w-full max-w-lg grid-cols-2 gap-2">
              <div className="h-14 animate-pulse rounded-2xl bg-muted" />
              <div className="h-14 animate-pulse rounded-2xl bg-muted" />
              <div className="h-14 animate-pulse rounded-2xl bg-muted" />
              <div className="h-14 animate-pulse rounded-2xl bg-muted" />
            </div>
            <div className="mt-4 h-36 w-full max-w-3xl animate-pulse rounded-[26px] bg-muted" />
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
