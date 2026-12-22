import type { OrderStatus } from "@/lib/data/schemas";

/**
 * Order-status pill: one dedicated token set per status (see globals.css)
 * so pills, Kanban rails, tables and timelines all speak the same colour.
 */
export const statusPillCls: Record<OrderStatus, string> = {
  new: "border-status-new-border bg-status-new-soft text-status-new",
  preparing: "border-status-preparing-border bg-status-preparing-soft text-status-preparing",
  shipped: "border-status-shipped-border bg-status-shipped-soft text-status-shipped",
  delivered: "border-status-delivered-border bg-status-delivered-soft text-status-delivered",
  cancelled: "border-status-cancelled-border bg-status-cancelled-soft text-status-cancelled",
};

export default function StatusPill({
  status,
  label,
}: {
  status: OrderStatus;
  label: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold leading-5 ${statusPillCls[status]}`}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {label}
    </span>
  );
}
