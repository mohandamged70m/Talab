import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import PageSkeleton from "@/components/PageSkeleton";
import EmptyState, { EmptyIcon } from "@/components/EmptyState";
import { CustomersIcon, ForwardIcon } from "@/components/icons";
import { getDictionary, getLocale } from "@/lib/i18n";
import { escapeSearchTerm, phoneSearchDigits } from "@/lib/phone";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return { title: t.customers.title };
}

async function CustomersPageInner({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [locale, session] = [await getLocale(), await requireBusinessPage()];
  const t = getDictionary(locale);
  const c = t.customers;
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { q } = await searchParams;
  const hasQuery = Boolean(q?.trim());
  const supabase = createServiceClient();

  let query = supabase
    .from("customers")
    .select("id, name, phone_e164, default_address, created_at")
    .eq("business_id", session.businessId)
    .order("created_at", { ascending: false })
    .limit(200);
  const nameNeedle = escapeSearchTerm(q ?? "");
  const digits = phoneSearchDigits(q ?? "");
  const orTerms: string[] = [];
  if (nameNeedle) orTerms.push(`name.ilike.%${nameNeedle}%`);
  if (digits) orTerms.push(`phone_e164.ilike.%${digits}%`);
  if (orTerms.length > 0) query = query.or(orTerms.join(","));
  const { data: customers } = await query;

  // Aggregate in pages: PostgREST caps a single response (~1000 rows),
  // so one unbounded fetch would silently undercount larger businesses.
  const agg = new Map<string, { count: number; spent: number }>();
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data: orders } = await supabase
      .from("orders")
      .select("customer_id, total")
      .eq("business_id", session.businessId)
      .neq("status", "cancelled")
      .not("customer_id", "is", null)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    const rows = orders ?? [];
    for (const o of rows) {
      const a = agg.get(o.customer_id as string) ?? { count: 0, spent: 0 };
      a.count += 1;
      a.spent += typeof o.total === "number" ? o.total : 0;
      agg.set(o.customer_id as string, a);
    }
    if (rows.length < PAGE) break;
  }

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

      {(customers ?? []).length === 0 ? (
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
          {(customers ?? []).map((cust) => {
            const a = agg.get(cust.id as string) ?? { count: 0, spent: 0 };
            const displayName = (cust.name as string | null) ?? t.unnamed;
            return (
              <li key={cust.id as string}>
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
                      {t.customers.ordersCount}: {formatCount(a.count, locale)} · {t.customers.totalSpent}: {formatMoneyEGP(a.spent, locale)}
                    </span>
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
