import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { getDailySummary } from "@/lib/summary";

async function SummaryPageInner() {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const s = await getDailySummary(session.businessId);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">ملخص اليوم</h1>
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border p-5">
          <p className="text-4xl font-bold">{s.ordersToday}</p>
          <p>طلبات اليوم</p>
        </div>
        <div className="rounded-2xl border p-5">
          <p className="text-4xl font-bold">{s.revenueToday} ج.م</p>
          <p>إيرادات اليوم (من {s.revenueOrdersCount} طلبات بإجمالي مُدخل)</p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-xl font-bold">الأكثر مبيعاً اليوم</h2>
        {s.topItems.length === 0 ? (
          <p className="opacity-70">لا توجد مبيعات اليوم بعد.</p>
        ) : (
          <ol className="list-decimal ps-6">
            {s.topItems.map(({ name, quantity }) => (
              <li key={name}>
                {name} × {quantity}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">عملاء متكررون</h2>
        {s.repeatCustomers.length === 0 ? (
          <p className="opacity-70">لا يوجد عملاء متكررون بعد.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {s.repeatCustomers.map((c) => (
              <li key={c.id}>
                <Link href={`/customers/${c.id}`} className="font-semibold underline">
                  {c.name ?? "بدون اسم"}
                </Link>
                {c.phone_e164 && (
                  <span dir="ltr" className="ms-2 opacity-70">
                    {c.phone_e164}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function SummaryPage() {
  return (
    <Suspense>
      <SummaryPageInner />
    </Suspense>
  );
}
