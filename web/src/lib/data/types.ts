import type { Database } from "@/lib/database.types";
import type { CaptureSource, CaptureStatus, OrderStatus, PaymentStatus } from "./schemas";

type Tables = Database["public"]["Tables"];
type Views = Database["public"]["Views"];

export type Seller = Tables["sellers"]["Row"];
export type Customer = Tables["customers"]["Row"];
export type Capture = Tables["captures"]["Row"];
export type Order = Tables["orders"]["Row"];
export type OrderItem = Tables["order_items"]["Row"];
export type OrderStatusHistory = Tables["order_status_history"]["Row"];
export type UsageCounter = Tables["usage_counters"]["Row"];
export type WhatsAppConnection = Tables["whatsapp_connections"]["Row"];
export type Product = Tables["products"]["Row"];

export type OrderTotal = Views["order_totals"]["Row"];
export type CustomerStats = Views["customer_stats"]["Row"];
export type DailyOrderStat = Views["daily_order_stats"]["Row"];
export type DailyItemSale = Views["daily_item_sales"]["Row"];

/** Shape stored in `captures.extraction` (Gemini result + normalized fields). */
export interface StoredExtraction {
  draft?: {
    customer_name?: string | null;
    phone?: string | null;
    address?: string | null;
    items?: Array<{ name: string; quantity: number | null; variant: string | null }>;
    delivery_notes?: string | null;
    payment_hint?: string | null;
    confidence?: Record<string, number>;
    missing_fields?: string[];
  };
  phoneE164?: string | null;
  highlightedFields?: string[];
  extractionSource?: "gemini" | "manual";
}

export interface CaptureRecord {
  id: string;
  seller_id: string;
  source: CaptureSource;
  raw_text: string | null;
  media_path: string | null;
  extraction: StoredExtraction | null;
  status: CaptureStatus;
  confirmed_at: string | null;
  created_at: string;
}

export interface OrderItemView {
  id: string;
  name: string;
  quantity: number;
  unit_price: number;
  variant: string | null;
}

export interface CustomerSummary {
  id: string;
  name: string | null;
  phone_e164: string;
  default_address: string | null;
}

/** One order card / row joined with its customer, items and derived total. */
export interface OrderBoardRow {
  id: string;
  seller_id: string;
  customer_id: string | null;
  source_capture_id: string | null;
  status: OrderStatus;
  delivery_fee: number;
  notes: string | null;
  payment_method: string | null;
  payment_status: PaymentStatus;
  paid_at: string | null;
  delivery_date: string | null;
  created_at: string;
  updated_at: string;
  customer: CustomerSummary | null;
  items: OrderItemView[];
  items_subtotal: number;
  total: number;
}

export interface OrderHistoryEntry {
  id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  actor_id: string;
  changed_at: string;
}

export interface OrderDetail extends OrderBoardRow {
  customer: (CustomerSummary & { notes: string | null }) | null;
  history: OrderHistoryEntry[];
  source_capture: {
    id: string;
    status: CaptureStatus;
    source: CaptureSource;
    raw_text: string | null;
    created_at: string;
  } | null;
}

export interface CustomerListRow extends Customer {
  orders_count: number;
  lifetime_value: number;
  last_order_at: string | null;
}

export interface CustomerOrderRow {
  id: string;
  status: OrderStatus;
  delivery_fee: number;
  notes: string | null;
  payment_method: string | null;
  payment_status: PaymentStatus;
  paid_at: string | null;
  delivery_date: string | null;
  created_at: string;
  items: OrderItemView[];
  items_subtotal: number;
  total: number;
}

export interface CustomerDetail {
  customer: Customer;
  stats: {
    orders_count: number;
    lifetime_value: number;
    last_order_at: string | null;
  };
  orders: CustomerOrderRow[];
}

export interface DailySummary {
  ordersToday: number;
  revenueToday: number;
  /** Non-cancelled orders today whose computed total is > 0. */
  revenueOrdersCount: number;
  topItems: Array<{ name: string; quantity: number }>;
  repeatCustomers: Array<{ id: string; name: string | null; phone_e164: string }>;
  /** Cash marked collected today (paid_at today), EGP. */
  collectedToday: number;
  /** Sum of totals for unpaid COD orders (not cancelled), EGP. */
  codOutstanding: number;
  codOrders: Array<{ id: string; customerName: string | null; phone: string | null; total: number }>;
  /** Items to prepare from new/preparing orders, aggregated by name+variant. */
  prepItems: Array<{ name: string; variant: string | null; quantity: number }>;
  /** Orders whose delivery_date is tomorrow (Cairo). */
  tomorrowDeliveries: Array<{ id: string; customerName: string | null; total: number; status: OrderStatus }>;
}

export interface DashboardAttentionItem {
  kind: "draft" | "stuck" | "unpaid" | "awaiting_reply";
  orderId?: string;
  captureId?: string;
  customerId?: string | null;
  title: string;
  detail: string;
  href: string;
  at: string;
}

export interface DashboardData {
  awaitingConfirmation: number;
  /** Open orders by current status: the day's pipeline at a glance. */
  pipeline: { new: number; preparing: number; shipped: number };
  /** Orders untouched in the same status for more than 24 hours. */
  stuckCount: number;
  /** Non-cancelled orders still unpaid (COD and other methods). */
  unpaidCount: number;
  collectedToday: number;
  codOutstanding: number;
  codCount: number;
  attention: DashboardAttentionItem[];
  trend14: Array<{ date: string; orders: number }>;
  topProducts14: Array<{ name: string; quantity: number }>;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };
