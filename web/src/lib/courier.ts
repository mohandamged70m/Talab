/**
 * Courier hand-off presets.
 *
 * These are CSV rows for a human uploading to the courier's dashboard, not an
 * API integration. Bosta's real bulk-upload template is only visible inside
 * their dashboard and changes over time, so this preset is a documented DEMO:
 * verify the column names against Bosta's current template before a live
 * upload.
 */

export const BOSTA_HEADERS = [
  "Business Reference",
  "Receiver Name",
  "Receiver Phone",
  "Receiver Address",
  "COD Amount",
  "Package Description",
  "Notes",
  "Delivery Date",
] as const;

export interface BostaRowInput {
  reference: string;
  customerName: string | null;
  phone: string | null;
  address: string | null;
  /** Cash the courier collects: order total unless already paid. */
  cod: number;
  items: string;
  notes: string | null;
  deliveryDate: string | null;
}

/** One Bosta demo row, in BOSTA_HEADERS order. */
export function bostaRow(o: BostaRowInput): string[] {
  return [
    o.reference,
    o.customerName ?? "",
    o.phone ?? "",
    o.address ?? "",
    String(o.cod),
    o.items,
    o.notes ?? "",
    o.deliveryDate ?? "",
  ];
}
