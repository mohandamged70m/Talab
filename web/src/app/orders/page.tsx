import { Suspense } from "react";
import Link from "next/link";
import TransitionButtons from "@/components/TransitionButtons";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { STATUS_FLOW, type OrderStatus } from "@/lib/orders";
import { buildConfirmationMessage, buildWhatsAppLink } from "@/lib/notifier";
import { searchCustomerIds } from "@/lib/customers";
import { formatDateTimeAr } from "@/lib/dates";

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "جديد",
  preparing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التوصيل",
  cancelled: "ملغي",
};
const STATUSES: OrderStatus[] = ["new", "preparing", "shipped", "delivered", "cancelled"];

interface OrderRow {
  id: string;
  status: OrderStatus;
  total: number | null;
  address: string | null;
  created_at: string;
  customer: { id: string; name: string | null; phone_e164: string | null } | null;
  items: Array<{ name: string; quantity: number | null; variant: string | null }>;
}

async function OrdersPageInner({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { status, q } = await searchParams;
  const supabase = createServiceClient();

  let query = supabase
    .from("orders")
    .select(
      "id, status, total, address, created_at, customer:customers(id, name, phone_e164), items:order_items(name, quantity, variant)",
    )
    .eq("business_id", session.businessId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (status && STATUSES.includes(status as OrderStatus)) query = query.eq("status", status);
  if (q) {
    // Resolve matching customers first so search reaches beyond the newest 200.
    const ids = await searchCustomerIds(supabase, session.businessId, q);
    query = query.in("customer_id", ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }

  const { data } = await query;
  const orders = (data ?? []) as unknown as OrderRow[];

  const { count: staleDrafts } = await supabase
    .from("inbox_items")
    .select("id", { count: "exact", head: true })
    .eq("business_id", session.businessId)
    .eq("status", "draft");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">الطلبات</h1>
        <a
          href={`/api/orders/export${status && STATUSES.includes(status as OrderStatus) ? `?status=${status}` : ""}`}
          className="rounded-full border border-teal-700 px-4 py-2 font-semibold text-teal-700"
        >
          تصدير CSV
        </a>
      </div>

      {(staleDrafts ?? 0) > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950">
          لديك {staleDrafts} مسوّدة بانتظار التأكيد —{" "}
          <Link href="/inbox" className="font-semibold underline">
            مراجعة المسودات
          </Link>
        </p>
      )}

      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="بحث بالاسم أو رقم الهاتف"
          className="flex-1 rounded-xl border p-3"
        />
        <select name="status" defaultValue={status ?? ""} className="rounded-xl border p-3">
          <option value="">كل الحالات</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white">
          بحث
        </button>
      </form>

      {orders.length === 0 && (
        <div className="flex flex-col items-start gap-4">
          <p className="text-lg opacity-70">لا توجد طلبات بعد.</p>
          <Link
            href="/capture"
            className="rounded-full bg-teal-700 px-8 py-4 text-xl font-semibold text-white"
          >
            التقاط أول طلب
          </Link>
        </div>
      )}

      {STATUSES.filter((s) => orders.some((o) => o.status === s)).map((s) => (
        <section key={s}>
          <h2 className="mb-2 text-xl font-bold">
            {STATUS_LABELS[s]} ({orders.filter((o) => o.status === s).length})
          </h2>
          <div className="flex flex-col gap-3">
            {orders
              .filter((o) => o.status === s)
              .map((o) => {
                const waLink = o.customer?.phone_e164
                  ? buildWhatsAppLink(
                      o.customer.phone_e164,
                      buildConfirmationMessage({
                        customerName: o.customer.name,
                        items: o.items,
                        total: o.total,
                        address: o.address,
                      }),
                    )
                  : null;
                return (
                  <article key={o.id} className="rounded-2xl border p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link href={`/orders/${o.id}`} className="text-lg font-semibold underline">
                        {o.customer?.name ?? "عميل بدون اسم"}
                      </Link>
                      <span dir="ltr" className="opacity-70">
                        {o.customer?.phone_e164 ?? ""}
                      </span>
                    </div>
                    <p className="text-sm opacity-60">{formatDateTimeAr(o.created_at)}</p>
                    <ul className="mt-1">
                      {o.items.map((i, idx) => (
                        <li key={idx}>
                          {i.name} × {i.quantity ?? 1}
                          {i.variant ? ` (${i.variant})` : ""}
                        </li>
                      ))}
                    </ul>
                    {o.total != null && <p>الإجمالي: {o.total} ج.م</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <TransitionButtons orderId={o.id} allowedNext={STATUS_FLOW[o.status]} />
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-green-600 px-4 py-2 font-semibold text-white"
                        >
                          تأكيد عبر واتساب
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </main>
  );
}

export default function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  return (
    <Suspense>
      <OrdersPageInner searchParams={searchParams} />
    </Suspense>
  );
}
