import { Suspense } from "react";
import Link from "next/link";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";

const STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  preparing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التوصيل",
  cancelled: "ملغي",
};

async function CustomerDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const supabase = createServiceClient();

  const { data: customer } = await supabase
    .from("customers")
    .select("id, name, phone_e164, default_address, notes, created_at")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();
  if (!customer) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-lg">لم يتم العثور على هذا العميل.</p>
      </main>
    );
  }

  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, total, created_at, items:order_items(name, quantity)")
    .eq("business_id", session.businessId)
    .eq("customer_id", id)
    .order("created_at", { ascending: false });

  const list = orders ?? [];
  const spent = list.reduce((s, o) => s + (typeof o.total === "number" ? o.total : 0), 0);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-6">
      <Link href="/customers" className="font-semibold text-teal-700 underline">
        ← كل العملاء
      </Link>
      <h1 className="text-3xl font-bold">{customer.name ?? "بدون اسم"}</h1>
      <p dir="ltr" className="text-start">
        {customer.phone_e164}
      </p>
      {typeof customer.default_address === "string" && customer.default_address && (
        <p>العنوان الافتراضي: {customer.default_address}</p>
      )}
      <p>
        عدد الطلبات: {list.length} — إجمالي الإنفاق: {spent} ج.م
      </p>

      <section>
        <h2 className="mb-2 text-xl font-bold">سجل الطلبات</h2>
        {list.length === 0 && <p className="opacity-70">لا توجد طلبات بعد.</p>}
        <ul className="flex flex-col gap-3">
          {list.map((o) => (
            <li key={o.id as string} className="rounded-2xl border p-4">
              <Link href={`/orders/${o.id}`} className="font-semibold underline">
                {STATUS_LABELS[o.status as string] ?? (o.status as string)}
              </Link>
              <span className="opacity-60"> — {new Date(o.created_at as string).toLocaleDateString("ar-EG")}</span>
              {typeof o.total === "number" && <p>الإجمالي: {o.total} ج.م</p>}
              <ul>
                {((o.items ?? []) as Array<{ name: string; quantity: number | null }>).map((i, idx) => (
                  <li key={idx}>
                    {i.name} × {i.quantity ?? 1}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <CustomerDetailPageInner params={params} />
    </Suspense>
  );
}
