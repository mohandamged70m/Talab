import { Suspense } from "react";
import Link from "next/link";
import TransitionButtons from "@/components/TransitionButtons";
import { ConfigNotice, requireBusinessPage } from "@/lib/page-guard";
import { createServiceClient } from "@/lib/supabase";
import { STATUS_FLOW, type OrderStatus } from "@/lib/orders";
import { buildConfirmationMessage, buildWhatsAppLink } from "@/lib/notifier";

const STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  preparing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التوصيل",
  cancelled: "ملغي",
};

async function OrderDetailPageInner({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireBusinessPage();
  if (!session.ok) return <ConfigNotice error={session.error} />;

  const { id } = await params;
  const supabase = createServiceClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, status, address, total, payment_method, notes, created_at, customer:customers(id, name, phone_e164), items:order_items(name, quantity, variant), events:order_events(from_status, to_status, actor_id, created_at)",
    )
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

  if (!order) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-lg">لم يتم العثور على هذا الطلب.</p>
      </main>
    );
  }

  const customer = order.customer as unknown as { id: string; name: string | null; phone_e164: string | null } | null;
  const items = (order.items ?? []) as Array<{ name: string; quantity: number | null; variant: string | null }>;
  const events = (order.events ?? []) as Array<{ from_status: string | null; to_status: string; created_at: string }>;
  const waLink = customer?.phone_e164
    ? buildWhatsAppLink(
        customer.phone_e164,
        buildConfirmationMessage({
          customerName: customer.name,
          items,
          total: (order.total as number | null) ?? null,
          address: (order.address as string | null) ?? null,
        }),
      )
    : null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-6">
      <Link href="/orders" className="font-semibold text-teal-700 underline">
        ← كل الطلبات
      </Link>
      <h1 className="text-3xl font-bold">{customer?.name ?? "عميل بدون اسم"}</h1>
      <p>الحالة: {STATUS_LABELS[order.status as string] ?? (order.status as string)}</p>
      {customer?.phone_e164 && (
        <p dir="ltr" className="text-start">
          {customer.phone_e164}
        </p>
      )}
      {typeof order.address === "string" && order.address && <p>العنوان: {order.address}</p>}
      {typeof order.payment_method === "string" && order.payment_method && <p>الدفع: {order.payment_method}</p>}
      {typeof order.notes === "string" && order.notes && <p>ملاحظات: {order.notes}</p>}
      {typeof order.total === "number" && <p>الإجمالي: {order.total} ج.م</p>}

      <section>
        <h2 className="mb-2 text-xl font-bold">المنتجات</h2>
        <ul>
          {items.map((i, idx) => (
            <li key={idx}>
              {i.name} × {i.quantity ?? 1}
              {i.variant ? ` (${i.variant})` : ""}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <TransitionButtons orderId={order.id as string} allowedNext={STATUS_FLOW[order.status as OrderStatus]} />
        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-green-600 px-4 py-2 font-semibold text-white"
          >
            إرسال تأكيد عبر واتساب
          </a>
        )}
      </div>

      <section>
        <h2 className="mb-2 text-xl font-bold">سجل الحالة</h2>
        <ul className="flex flex-col gap-1">
          {events.map((e, idx) => (
            <li key={idx}>
              {e.from_status ? `${STATUS_LABELS[e.from_status] ?? e.from_status} ← ` : ""}
              {STATUS_LABELS[e.to_status] ?? e.to_status}
              <span className="opacity-60"> — {new Date(e.created_at).toLocaleString("ar-EG")}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <OrderDetailPageInner params={params} />
    </Suspense>
  );
}
