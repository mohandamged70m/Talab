import type { PaymentStatus } from "@/lib/data/schemas";
import { Badge } from "./ui/badge";

/** Payment state chip: paid = green, unpaid = amber (due). */
export default function PaymentBadge({
  status,
  paidLabel,
  unpaidLabel,
}: {
  status: PaymentStatus;
  paidLabel: string;
  unpaidLabel: string;
}) {
  return status === "paid" ? (
    <Badge variant="success">{paidLabel}</Badge>
  ) : (
    <Badge variant="warning">{unpaidLabel}</Badge>
  );
}
