import type { OrderStatus } from "@/lib/data/schemas";

/**
 * Order-status pill: each status gets a tinted surface from its own hue
 * (accent for New, amber for Preparing, sky for Shipped, green for
 * Delivered, red for Cancelled) instead of one grey for everything.
 */
const STATUS_CLS: Record<OrderStatus, string> = {
  new: "bg-accent-soft text-accent",
  preparing: "bg-warn-soft text-warn",
  shipped: "bg-info-soft text-info",
  delivered: "bg-success-soft text-success",
  cancelled: "bg-danger-soft text-danger",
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
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLS[status]}`}
    >
      {label}
    </span>
  );
}
