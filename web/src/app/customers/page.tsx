import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigNotice, requireSellerPage } from "@/lib/page-guard";
import { listCustomers } from "@/lib/data/queries";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import { formatDateTime } from "@/lib/dates";
import PageSkeleton from "@/components/PageSkeleton";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { CustomersIcon, ForwardIcon } from "@/components/icons";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.customers.title };
}

async function CustomersPageInner({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [locale, session] = [await getLocale(), await requireSellerPage()];
  const t = getDictionary(locale);
  const c = t.customers;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { q } = await searchParams;
  const hasQuery = Boolean(q?.trim());
  const customers = await listCustomers(session.sellerId, {
    q: q?.trim() || undefined,
  });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:p-6">
      <h1 className="text-[28px] font-bold sm:text-3xl">{c.title}</h1>
      <form className="flex flex-wrap gap-2" role="search">
        <label htmlFor="customer-search" className="sr-only">
          {c.searchAria}
        </label>
        <input
          id="customer-search"
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          defaultValue={q ?? ""}
          placeholder={c.searchPlaceholder}
          className="min-w-0 flex-1 basis-44 rounded-xl border border-border bg-card p-3 text-base transition-colors duration-150 focus:border-accent"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 flex-1 basis-20 items-center justify-center rounded-full bg-accent px-5 py-3 font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover motion-reduce:transition-none sm:flex-none"
        >
          {c.search}
        </button>
      </form>

      {customers.length === 0 ? (
        hasQuery ? (
          <EmptyState
            icon={
              <EmptyIcon>
                <CustomersIcon className="size-6" />
              </EmptyIcon>
            }
            text={c.noResults}
            href="/customers"
            cta={c.clearSearch}
          />
        ) : (
          <EmptyState
            icon={
              <EmptyIcon>
                <CustomersIcon className="size-6" />
              </EmptyIcon>
            }
            text={c.empty}
            href="/capture"
            cta={c.emptyCta}
          />
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {customers.map((cust) => {
            const displayName = cust.name ?? t.unnamed;
            return (
              <li key={cust.id}>
                <Link
                  href={`/customers/${cust.id}`}
                  aria-label={`${t.customers.customerAria} ${displayName}`}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-all duration-150 hover:border-accent hover:shadow-lift motion-reduce:transition-none"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-lg font-bold text-accent"
                  >
                    {displayName.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{displayName}</span>
                    <span className="block truncate text-sm tabular-nums text-muted-foreground">
                      {t.customers.ordersCount}: {formatCount(cust.orders_count, locale)} · {t.customers.totalSpent}: {formatMoneyEGP(cust.lifetime_value, locale)}
                      {cust.last_order_at
                        ? ` · ${t.customers.lastOrderCol}: ${formatDateTime(cust.last_order_at, locale)}`
                        : ""}
                    </span>
                    {(cust.tags ?? []).length > 0 && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {(cust.tags ?? []).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent"
                          >
                            {tag}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span dir="ltr" className="sr-only shrink-0 tabular-nums text-muted-foreground min-[420px]:not-sr-only">
                    {cust.phone_e164}
                  </span>
                  <ForwardIcon className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export default function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <CustomersPageInner searchParams={searchParams} />
    </Suspense>
  );
}
