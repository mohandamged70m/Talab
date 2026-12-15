import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";

async function CustomersPageInner({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { q } = await searchParams;
  const supabase = createServiceClient();

  let query = supabase
    .from("customers")
    .select("id, name, phone_e164, default_address, created_at")
    .eq("business_id", session.businessId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (q) query = query.or(`name.ilike.%${q}%,phone_e164.ilike.%${q}%`);
  const { data: customers } = await query;

  const { data: orders } = await supabase
    .from("orders")
    .select("customer_id, total")
    .eq("business_id", session.businessId)
    .not("customer_id", "is", null);
  const agg = new Map<string, { count: number; spent: number }>();
  for (const o of orders ?? []) {
    const a = agg.get(o.customer_id as string) ?? { count: 0, spent: 0 };
    a.count += 1;
    a.spent += typeof o.total === "number" ? o.total : 0;
    agg.set(o.customer_id as string, a);
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">العملاء</h1>
      <form className="flex gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="بحث بالاسم أو رقم الهاتف" className="flex-1 rounded-xl border p-3" />
        <button type="submit" className="rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white">
          بحث
        </button>
      </form>

      {(customers ?? []).length === 0 && <p className="text-lg opacity-70">لا يوجد عملاء بعد.</p>}

      <ul className="flex flex-col gap-3">
        {(customers ?? []).map((c) => {
          const a = agg.get(c.id as string) ?? { count: 0, spent: 0 };
          return (
            <li key={c.id as string} className="rounded-2xl border p-4">
              <Link href={`/customers/${c.id}`} className="text-lg font-semibold underline">
                {c.name ?? "بدون اسم"}
              </Link>
              <span dir="ltr" className="ms-2 opacity-70">
                {c.phone_e164}
              </span>
              <p className="mt-1">
                طلبات: {a.count} — إجمالي الإنفاق: {a.spent} ج.م
              </p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

export default function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense>
      <CustomersPageInner searchParams={searchParams} />
    </Suspense>
  );
}
