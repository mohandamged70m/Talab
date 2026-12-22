import "server-only";
import { cairoDateKey, cairoDayStartUtc } from "@/lib/dates";
import { escapeSearchTerm, phoneSearchDigits } from "@/lib/phone";
import { chunk, db, requireSellerId } from "./client";
import type { OrderStatus, PaymentStatus } from "./schemas";
import type {
  CaptureRecord,
  Customer,
  CustomerDetail,
  CustomerListRow,
  CustomerOrderRow,
  CustomerSummary,
  DailySummary,
  DashboardData,
  OrderBoardRow,
  OrderDetail,
  OrderItemView,
  OrderTotal,
  Product,
  Seller,
  StoredExtraction,
  WhatsAppConnection,
} from "./types";

/**
 * Read side of the v2 data-access layer. Every function takes the seller id
 * resolved from the authenticated session and scopes every query by it.
 * Components/pages must go through this module (or a server action), never
 * through Supabase directly.
 */

interface RawOrderItem {
  id: string;
  name: string;
  quantity: number | null;
  unit_price: number | null;
  variant: string | null;
}

interface RawOrderRow {
  id: string;
  seller_id: string;
  customer_id: string | null;
  source_capture_id: string | null;
  status: string;
  delivery_fee: number;
  notes: string | null;
  payment_method: string | null;
  payment_status?: string | null;
  paid_at?: string | null;
  delivery_date?: string | null;
  created_at: string;
  updated_at: string;
  customer: CustomerSummary | null;
  items: RawOrderItem[] | null;
}

interface RawOrderDetailRow extends RawOrderRow {
  customer: (CustomerSummary & { notes: string | null }) | null;
  history: Array<{
    id: string;
    from_status: string | null;
    to_status: string;
    actor_id: string;
    changed_at: string;
  }> | null;
  source_capture: {
    id: string;
    status: string;
    source: string;
    raw_text: string | null;
    created_at: string;
  } | null;
}

interface RawCustomerOrderRow {
  id: string;
  status: string;
  delivery_fee: number;
  notes: string | null;
  payment_method: string | null;
  payment_status?: string | null;
  paid_at?: string | null;
  delivery_date?: string | null;
  created_at: string;
  items: RawOrderItem[] | null;
}

function toItemView(item: RawOrderItem): OrderItemView {
  return {
    id: item.id,
    name: item.name,
    quantity: Number(item.quantity ?? 1),
    unit_price: Number(item.unit_price ?? 0),
    variant: item.variant ?? null,
  };
}

// ------------------------------------------------------------------ sellers

export async function getSellerByClerkId(clerkUserId: string): Promise<Seller | null> {
  if (!clerkUserId) throw new Error("clerk_user_id_required");
  const { data, error } = await db()
    .from("sellers")
    .select("*")
    .eq("clerk_user_id", clerkUserId)
    .maybeSingle();
  if (error) throw new Error(`seller lookup failed: ${error.message}`);
  return (data as Seller | null) ?? null;
}

export async function getSellerById(sellerId: string): Promise<Seller | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db().from("sellers").select("*").eq("id", sid).maybeSingle();
  if (error) throw new Error(`seller lookup failed: ${error.message}`);
  return (data as Seller | null) ?? null;
}

// ------------------------------------------------------------------ whatsapp

/** Connection state the WhatsApp worker last reported for this Seller.
 *  `whatsapp_connections` ships with a later migration, so a missing table
 *  degrades to "not linked" instead of failing the dashboard or /whatsapp. */
export async function getWhatsAppConnection(sellerId: string): Promise<WhatsAppConnection | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("whatsapp_connections")
    .select("*")
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw new Error(`whatsapp connection lookup failed: ${error.message}`);
  }
  return (data as WhatsAppConnection | null) ?? null;
}

// ------------------------------------------------------------------ customers

/** Customer ids matching name substring or phone digits substring within one
 *  seller. Used before the orders limit so search reaches older orders. */
export async function searchCustomerIds(sellerId: string, q: string): Promise<string[]> {
  const sid = requireSellerId(sellerId);
  const nameNeedle = escapeSearchTerm(q);
  const digits = phoneSearchDigits(q);
  const orTerms: string[] = [];
  if (nameNeedle) orTerms.push(`name.ilike.%${nameNeedle}%`);
  if (digits) orTerms.push(`phone_e164.ilike.%${digits}%`);
  if (orTerms.length === 0) return [];

  const { data, error } = await db()
    .from("customers")
    .select("id")
    .eq("seller_id", sid)
    .or(orTerms.join(","))
    .limit(500);
  if (error) throw new Error(`customers search failed: ${error.message}`);
  return (data ?? []).map((r) => r.id);
}

async function fetchCustomerStats(
  sellerId: string,
  customerIds: string[],
): Promise<Map<string, { orders_count: number; lifetime_value: number; last_order_at: string | null }>> {
  const map = new Map<string, { orders_count: number; lifetime_value: number; last_order_at: string | null }>();
  if (customerIds.length === 0) return map;
  const client = db();
  for (const part of chunk(customerIds, 100)) {
    const { data, error } = await client
      .from("customer_stats")
      .select("customer_id, orders_count, lifetime_value, last_order_at")
      .eq("seller_id", sellerId)
      .in("customer_id", part);
    if (error) throw new Error(`customer stats failed: ${error.message}`);
    for (const row of data ?? []) {
      map.set(row.customer_id, {
        orders_count: Number(row.orders_count ?? 0),
        lifetime_value: Number(row.lifetime_value ?? 0),
        last_order_at: row.last_order_at ?? null,
      });
    }
  }
  return map;
}

export async function listCustomers(
  sellerId: string,
  opts: { q?: string; limit?: number } = {},
): Promise<CustomerListRow[]> {
  const sid = requireSellerId(sellerId);
  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
  let query = db()
    .from("customers")
    .select("id, seller_id, name, phone_e164, default_address, notes, tags, created_at, updated_at")
    .eq("seller_id", sid)
    .order("created_at", { ascending: false })
    .limit(limit);

  const nameNeedle = escapeSearchTerm(opts.q ?? "");
  const digits = phoneSearchDigits(opts.q ?? "");
  const orTerms: string[] = [];
  if (nameNeedle) orTerms.push(`name.ilike.%${nameNeedle}%`);
  if (digits) orTerms.push(`phone_e164.ilike.%${digits}%`);
  if (orTerms.length > 0) query = query.or(orTerms.join(","));

  const { data, error } = await query;
  if (error) throw new Error(`customers list failed: ${error.message}`);
  const customers = (data ?? []) as unknown as Customer[];
  const stats = await fetchCustomerStats(sid, customers.map((c) => c.id));
  return customers.map((c) => {
    const s = stats.get(c.id);
    return {
      ...c,
      orders_count: s?.orders_count ?? 0,
      lifetime_value: s?.lifetime_value ?? 0,
      last_order_at: s?.last_order_at ?? null,
    };
  });
}

export async function getCustomerDetail(
  sellerId: string,
  customerId: string,
): Promise<CustomerDetail | null> {
  const sid = requireSellerId(sellerId);
  const client = db();
  const { data: customerRow, error } = await client
    .from("customers")
    .select("id, seller_id, name, phone_e164, default_address, notes, tags, created_at, updated_at")
    .eq("id", customerId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`customer lookup failed: ${error.message}`);
  if (!customerRow) return null;
  const customer = customerRow as unknown as Customer;

  const PAGE = 500;
  const rawOrders: RawCustomerOrderRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error: oErr } = await client
      .from("orders")
      .select(
        "id, status, delivery_fee, notes, payment_method, payment_status, paid_at, delivery_date, created_at, items:order_items(id, name, quantity, unit_price, variant)",
      )
      .eq("seller_id", sid)
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1);
    if (oErr) throw new Error(`customer orders failed: ${oErr.message}`);
    const rows = (data ?? []) as unknown as RawCustomerOrderRow[];
    rawOrders.push(...rows);
    if (rows.length < PAGE) break;
  }

  const [statsMap, totals] = await Promise.all([
    fetchCustomerStats(sid, [customerId]),
    fetchOrderTotals(sid, rawOrders.map((o) => o.id)),
  ]);

  const orders: CustomerOrderRow[] = rawOrders.map((o) => {
    const t = totals.get(o.id);
    return {
      id: o.id,
      status: o.status as OrderStatus,
      delivery_fee: Number(o.delivery_fee ?? 0),
      notes: o.notes,
      payment_method: o.payment_method,
      payment_status: (o.payment_status === "paid" ? "paid" : "unpaid") as PaymentStatus,
      paid_at: o.paid_at ?? null,
      delivery_date: o.delivery_date ?? null,
      created_at: o.created_at,
      items: (o.items ?? []).map(toItemView),
      items_subtotal: Number(t?.items_subtotal ?? 0),
      total: Number(t?.total ?? 0),
    };
  });

  const stats = statsMap.get(customerId);
  return {
    customer,
    stats: {
      orders_count: stats?.orders_count ?? 0,
      lifetime_value: stats?.lifetime_value ?? 0,
      last_order_at: stats?.last_order_at ?? null,
    },
    orders,
  };
}

// ------------------------------------------------------------------ products

/** Catalog products for one Seller, alphabetical. `activeOnly` feeds the
 *  review form's price matching; the catalog page lists everything. */
export async function listProducts(
  sellerId: string,
  opts: { q?: string; activeOnly?: boolean; limit?: number } = {},
): Promise<Product[]> {
  const sid = requireSellerId(sellerId);
  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
  let query = db()
    .from("products")
    .select("*")
    .eq("seller_id", sid)
    .order("name", { ascending: true })
    .limit(limit);
  if (opts.activeOnly) query = query.eq("active", true);
  const needle = escapeSearchTerm(opts.q ?? "");
  if (needle) query = query.ilike("name", `%${needle}%`);
  const { data, error } = await query;
  if (error) throw new Error(`products list failed: ${error.message}`);
  return (data ?? []) as Product[];
}

export async function getProduct(sellerId: string, productId: string): Promise<Product | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("products")
    .select("*")
    .eq("id", productId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`product lookup failed: ${error.message}`);
  return (data as Product | null) ?? null;
}

// -------------------------------------------------------------------- orders
async function fetchOrderTotals(
  sellerId: string,
  orderIds: string[],
): Promise<Map<string, OrderTotal>> {
  const map = new Map<string, OrderTotal>();
  if (orderIds.length === 0) return map;
  const client = db();
  for (const part of chunk(orderIds, 100)) {
    const { data, error } = await client
      .from("order_totals")
      .select("*")
      .eq("seller_id", sellerId)
      .in("order_id", part);
    if (error) throw new Error(`order totals failed: ${error.message}`);
    for (const row of data ?? []) map.set(row.order_id, row);
  }
  return map;
}

export async function listOrdersBoard(
  sellerId: string,
  opts: { status?: OrderStatus; q?: string; limit?: number; date?: "today"; paymentStatus?: PaymentStatus; codDue?: boolean; deliveryDate?: string } = {},
): Promise<OrderBoardRow[]> {
  const sid = requireSellerId(sellerId);
  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
  let query = db()
    .from("orders")
    .select(
      "id, seller_id, customer_id, source_capture_id, status, delivery_fee, notes, payment_method, payment_status, paid_at, delivery_date, created_at, updated_at, customer:customers(id, name, phone_e164, default_address), items:order_items(id, name, quantity, unit_price, variant)",
    )
    .eq("seller_id", sid)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (opts.status) query = query.eq("status", opts.status);
  if (opts.paymentStatus) query = query.eq("payment_status", opts.paymentStatus);
  if (opts.codDue) {
    query = query.eq("payment_status", "unpaid").eq("payment_method", "cod").neq("status", "cancelled");
  }
  if (opts.deliveryDate) query = query.eq("delivery_date", opts.deliveryDate);
  if (opts.date === "today") {
    query = query.gte("created_at", cairoDayStartUtc().toISOString());
  }
  const q = opts.q?.trim();
  if (q) {
    const ids = await searchCustomerIds(sid, q);
    query = query.in(
      "customer_id",
      ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"],
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(`orders list failed: ${error.message}`);
  const rows = (data ?? []) as unknown as RawOrderRow[];
  const totals = await fetchOrderTotals(sid, rows.map((r) => r.id));
  return rows.map((r) => {
    const t = totals.get(r.id);
    return {
      id: r.id,
      seller_id: r.seller_id,
      customer_id: r.customer_id,
      source_capture_id: r.source_capture_id,
      status: r.status as OrderStatus,
      delivery_fee: Number(r.delivery_fee ?? 0),
      notes: r.notes,
      payment_method: r.payment_method,
      payment_status: (r.payment_status === "paid" ? "paid" : "unpaid") as PaymentStatus,
      paid_at: r.paid_at ?? null,
      delivery_date: r.delivery_date ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
      customer: r.customer ?? null,
      items: (r.items ?? []).map(toItemView),
      items_subtotal: Number(t?.items_subtotal ?? 0),
      total: Number(t?.total ?? 0),
    };
  });
}

export async function getOrderDetail(
  sellerId: string,
  orderId: string,
): Promise<OrderDetail | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("orders")
    .select(
      "id, seller_id, customer_id, source_capture_id, status, delivery_fee, notes, payment_method, payment_status, paid_at, delivery_date, created_at, updated_at, customer:customers(id, name, phone_e164, default_address, notes), items:order_items(id, name, quantity, unit_price, variant), history:order_status_history(id, from_status, to_status, actor_id, changed_at), source_capture:captures(id, status, source, raw_text, created_at)",
    )
    .eq("id", orderId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`order lookup failed: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as RawOrderDetailRow;
  const totals = await fetchOrderTotals(sid, [orderId]);
  const t = totals.get(orderId);
  const history = [...(row.history ?? [])]
    .map((h) => ({
      id: h.id,
      from_status: (h.from_status as OrderStatus | null) ?? null,
      to_status: h.to_status as OrderStatus,
      actor_id: h.actor_id,
      changed_at: h.changed_at,
    }))
    .sort((a, b) => a.changed_at.localeCompare(b.changed_at));

  return {
    id: row.id,
    seller_id: row.seller_id,
    customer_id: row.customer_id,
    source_capture_id: row.source_capture_id,
    status: row.status as OrderStatus,
    delivery_fee: Number(row.delivery_fee ?? 0),
    notes: row.notes,
    payment_method: row.payment_method,
    payment_status: (row.payment_status === "paid" ? "paid" : "unpaid") as PaymentStatus,
    paid_at: row.paid_at ?? null,
    delivery_date: row.delivery_date ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    customer: row.customer ?? null,
    items: (row.items ?? []).map(toItemView),
    items_subtotal: Number(t?.items_subtotal ?? 0),
    total: Number(t?.total ?? 0),
    history,
    source_capture: row.source_capture
      ? {
          id: row.source_capture.id,
          status: row.source_capture.status as CaptureRecord["status"],
          source: row.source_capture.source as CaptureRecord["source"],
          raw_text: row.source_capture.raw_text,
          created_at: row.source_capture.created_at,
        }
      : null,
  };
}

/** All orders for CSV export, paginated past PostgREST's response cap. */
export async function listOrdersForExport(
  sellerId: string,
  opts: { status?: OrderStatus } = {},
): Promise<OrderBoardRow[]> {
  const sid = requireSellerId(sellerId);
  const PAGE = 1000;
  const raw: RawOrderRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = db()
      .from("orders")
      .select(
        "id, seller_id, customer_id, source_capture_id, status, delivery_fee, notes, payment_method, payment_status, paid_at, delivery_date, created_at, updated_at, customer:customers(id, name, phone_e164, default_address), items:order_items(id, name, quantity, unit_price, variant)",
      )
      .eq("seller_id", sid)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1);
    if (opts.status) query = query.eq("status", opts.status);
    const { data, error } = await query;
    if (error) throw new Error(`orders export failed: ${error.message}`);
    const rows = (data ?? []) as unknown as RawOrderRow[];
    raw.push(...rows);
    if (rows.length < PAGE) break;
  }
  const totals = await fetchOrderTotals(sid, raw.map((r) => r.id));
  return raw.map((r) => {
    const t = totals.get(r.id);
    return {
      id: r.id,
      seller_id: r.seller_id,
      customer_id: r.customer_id,
      source_capture_id: r.source_capture_id,
      status: r.status as OrderStatus,
      delivery_fee: Number(r.delivery_fee ?? 0),
      notes: r.notes,
      payment_method: r.payment_method,
      payment_status: (r.payment_status === "paid" ? "paid" : "unpaid") as PaymentStatus,
      paid_at: r.paid_at ?? null,
      delivery_date: r.delivery_date ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
      customer: r.customer ?? null,
      items: (r.items ?? []).map(toItemView),
      items_subtotal: Number(t?.items_subtotal ?? 0),
      total: Number(t?.total ?? 0),
    };
  });
}

// ------------------------------------------------------------------ captures

export function toCaptureRecord(row: unknown): CaptureRecord {
  const r = row as Omit<CaptureRecord, "extraction" | "source" | "status"> & {
    extraction: unknown;
    source: string;
    status: string;
  };
  return {
    id: r.id,
    seller_id: r.seller_id,
    source: r.source as CaptureRecord["source"],
    raw_text: r.raw_text,
    media_path: r.media_path,
    extraction: (r.extraction ?? null) as StoredExtraction | null,
    status: r.status as CaptureRecord["status"],
    confirmed_at: r.confirmed_at,
    created_at: r.created_at,
  };
}

export async function listPendingCaptures(
  sellerId: string,
  limit = 100,
): Promise<CaptureRecord[]> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("captures")
    .select("id, seller_id, source, raw_text, media_path, extraction, status, confirmed_at, created_at")
    .eq("seller_id", sid)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));
  if (error) throw new Error(`captures list failed: ${error.message}`);
  return (data ?? []).map(toCaptureRecord);
}

/** Newest pending draft for the in-app notifier (one cheap row). */
export async function getLatestPendingCapture(
  sellerId: string,
): Promise<{ id: string; createdAt: string; customerName: string | null } | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("captures")
    .select("id, created_at, extraction")
    .eq("seller_id", sid)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`latest capture lookup failed: ${error.message}`);
  if (!data) return null;
  const extraction = data.extraction as StoredExtraction | null;
  return {
    id: data.id,
    createdAt: data.created_at,
    customerName: extraction?.draft?.customer_name ?? null,
  };
}

export async function countPendingCaptures(sellerId: string): Promise<number> {
  const sid = requireSellerId(sellerId);
  const { count, error } = await db()
    .from("captures")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", sid)
    .eq("status", "pending");
  if (error) throw new Error(`pending captures count failed: ${error.message}`);
  return count ?? 0;
}

export async function getCapture(
  sellerId: string,
  captureId: string,
): Promise<CaptureRecord | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("captures")
    .select("id, seller_id, source, raw_text, media_path, extraction, status, confirmed_at, created_at")
    .eq("id", captureId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`capture lookup failed: ${error.message}`);
  return data ? toCaptureRecord(data) : null;
}

// ------------------------------------------------------------------- summary

function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

interface ReportOrderRow {
  id: string;
  status: string;
  payment_method: string | null;
  payment_status: string | null;
  paid_at: string | null;
  delivery_date: string | null;
  created_at: string;
  customer: { name: string | null; phone_e164: string } | null;
  items?: RawOrderItem[] | null;
}

const REPORT_SELECT =
  "id, status, payment_method, payment_status, paid_at, delivery_date, created_at, customer:customers(name, phone_e164), items:order_items(id, name, quantity, unit_price, variant)";

export async function getCaptureMediaUrl(
  sellerId: string,
  mediaPath: string | null,
): Promise<string | null> {
  if (!mediaPath || !mediaPath.startsWith(`${sellerId}/`)) return null;
  const { data, error } = await db()
    .storage.from("inbox-media")
    .createSignedUrl(mediaPath, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function getDailySummary(
  sellerId: string,
  now: Date = new Date(),
): Promise<DailySummary> {
  const sid = requireSellerId(sellerId);
  const today = cairoDateKey(now);
  const client = db();

  const [dailyRes, itemsRes, repeatRes] = await Promise.all([
    client
      .from("daily_order_stats")
      .select("orders_count, revenue_orders_count, revenue")
      .eq("seller_id", sid)
      .eq("cairo_date", today)
      .maybeSingle(),
    client
      .from("daily_item_sales")
      .select("name, quantity_sold")
      .eq("seller_id", sid)
      .eq("cairo_date", today)
      .order("quantity_sold", { ascending: false })
      .order("name", { ascending: true })
      .limit(5),
    client
      .from("customer_stats")
      .select("customer_id, orders_count")
      .eq("seller_id", sid)
      .gt("orders_count", 1)
      .order("orders_count", { ascending: false })
      .order("customer_id", { ascending: true })
      .limit(5),
  ]);

  if (dailyRes.error) throw new Error(`daily stats failed: ${dailyRes.error.message}`);
  if (itemsRes.error) throw new Error(`daily items failed: ${itemsRes.error.message}`);
  if (repeatRes.error) throw new Error(`repeat customers failed: ${repeatRes.error.message}`);

  const repeatRows = repeatRes.data ?? [];
  let repeatCustomers: DailySummary["repeatCustomers"] = [];
  if (repeatRows.length > 0) {
    const ids = repeatRows.map((r) => r.customer_id);
    const { data: customers, error } = await client
      .from("customers")
      .select("id, name, phone_e164")
      .eq("seller_id", sid)
      .in("id", ids);
    if (error) throw new Error(`repeat customers lookup failed: ${error.message}`);
    const byId = new Map((customers ?? []).map((c) => [c.id, c]));
    repeatCustomers = ids
      .map((id) => byId.get(id))
      .filter((c): c is { id: string; name: string | null; phone_e164: string } => Boolean(c));
  }

  const tomorrowKey = addDaysToKey(today, 1);
  const dayStartIso = cairoDayStartUtc(now).toISOString();
  const client2 = db();
  const [codRes, prepRes, tomorrowRes, paidTodayRes] = await Promise.all([
    client2
      .from("orders")
      .select(REPORT_SELECT)
      .eq("seller_id", sid)
      .eq("payment_status", "unpaid")
      .eq("payment_method", "cod")
      .neq("status", "cancelled")
      .order("created_at", { ascending: true })
      .limit(200),
    client2
      .from("orders")
      .select(REPORT_SELECT)
      .eq("seller_id", sid)
      .in("status", ["new", "preparing"])
      .order("created_at", { ascending: true })
      .limit(200),
    client2
      .from("orders")
      .select(REPORT_SELECT)
      .eq("seller_id", sid)
      .eq("delivery_date", tomorrowKey)
      .neq("status", "cancelled")
      .order("created_at", { ascending: true })
      .limit(200),
    client2
      .from("orders")
      .select("id, paid_at")
      .eq("seller_id", sid)
      .eq("payment_status", "paid")
      .gte("paid_at", dayStartIso)
      .neq("status", "cancelled")
      .limit(500),
  ]);
  for (const [name, res] of [
    ["cod orders", codRes],
    ["prep orders", prepRes],
    ["tomorrow orders", tomorrowRes],
    ["paid today orders", paidTodayRes],
  ] as const) {
    if (res.error) throw new Error(`${name} failed: ${res.error.message}`);
  }
  const codRows = (codRes.data ?? []) as unknown as ReportOrderRow[];
  const prepRows = (prepRes.data ?? []) as unknown as ReportOrderRow[];
  const tomorrowRows = (tomorrowRes.data ?? []) as unknown as ReportOrderRow[];
  const [codTotals, tomorrowTotals, paidTotals] = await Promise.all([
    fetchOrderTotals(sid, codRows.map((r) => r.id)),
    fetchOrderTotals(sid, tomorrowRows.map((r) => r.id)),
    fetchOrderTotals(sid, (paidTodayRes.data ?? []).map((r) => r.id)),
  ]);
  const prepMap = new Map<string, { name: string; variant: string | null; quantity: number }>();
  for (const row of prepRows) {
    for (const item of row.items ?? []) {
      const key = `${item.name}::${item.variant ?? ""}`;
      const existing = prepMap.get(key);
      const qty = Number(item.quantity ?? 1);
      if (existing) existing.quantity += qty;
      else prepMap.set(key, { name: item.name, variant: item.variant ?? null, quantity: qty });
    }
  }

  return {
    ordersToday: Number(dailyRes.data?.orders_count ?? 0),
    revenueToday: Number(dailyRes.data?.revenue ?? 0),
    revenueOrdersCount: Number(dailyRes.data?.revenue_orders_count ?? 0),
    topItems: (itemsRes.data ?? []).map((i) => ({
      name: i.name,
      quantity: Number(i.quantity_sold ?? 0),
    })),
    repeatCustomers,
    collectedToday: [...paidTotals.values()].reduce((sum, t) => sum + Number(t?.total ?? 0), 0),
    codOutstanding: codRows.reduce((sum, r) => sum + Number(codTotals.get(r.id)?.total ?? 0), 0),
    codOrders: codRows.map((r) => ({
      id: r.id,
      customerName: r.customer?.name ?? null,
      phone: r.customer?.phone_e164 ?? null,
      total: Number(codTotals.get(r.id)?.total ?? 0),
    })),
    prepItems: [...prepMap.values()].sort((a, b) => b.quantity - a.quantity),
    tomorrowDeliveries: tomorrowRows.map((r) => ({
      id: r.id,
      customerName: r.customer?.name ?? null,
      total: Number(tomorrowTotals.get(r.id)?.total ?? 0),
      status: r.status as OrderStatus,
    })),
  };
}

export async function getDashboard(
  sellerId: string,
  now: Date = new Date(),
): Promise<DashboardData> {
  const sid = requireSellerId(sellerId);
  const client = db();
  const todayKey = cairoDateKey(now);
  const startKey = addDaysToKey(todayKey, -13);
  const dayStartIso = cairoDayStartUtc(now).toISOString();
  const twoHoursAgoIso = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const dayAgoIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  const [
    awaitingConfirmation,
    shippedRes,
    newOpenRes,
    preparingRes,
    trendRes,
    topRes,
    pendingRes,
    stuckRes,
    unpaidRes,
    paidRes,
    codRes,
  ] = await Promise.all([
      countPendingCaptures(sid),
      client
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", sid)
        .eq("status", "shipped"),
      client
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", sid)
        .eq("status", "new"),
      client
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", sid)
        .eq("status", "preparing"),
      client
        .from("daily_order_stats")
        .select("cairo_date, orders_count")
        .eq("seller_id", sid)
        .gte("cairo_date", startKey)
        .lte("cairo_date", todayKey)
        .order("cairo_date", { ascending: true })
        .limit(31),
      client
        .from("daily_item_sales")
        .select("name, quantity_sold")
        .eq("seller_id", sid)
        .gte("cairo_date", startKey)
        .lte("cairo_date", todayKey)
        .limit(1000),
      client
        .from("captures")
        .select("id, status, source, raw_text, created_at")
        .eq("seller_id", sid)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(50),
      client
        .from("orders")
        .select("id, status, updated_at, customer:customers(id, name)", { count: "exact" })
        .eq("seller_id", sid)
        .in("status", ["new", "preparing", "shipped"])
        .lt("updated_at", dayAgoIso)
        .order("updated_at", { ascending: true })
        .limit(10),
      client
        .from("orders")
        .select("id, status, created_at, customer:customers(id, name)", { count: "exact" })
        .eq("seller_id", sid)
        .eq("payment_status", "unpaid")
        .neq("status", "cancelled")
        .order("created_at", { ascending: true })
        .limit(5),
      client
        .from("orders")
        .select("id")
        .eq("seller_id", sid)
        .eq("payment_status", "paid")
        .gte("paid_at", dayStartIso)
        .neq("status", "cancelled")
        .limit(500),
      client
        .from("orders")
        .select("id")
        .eq("seller_id", sid)
        .eq("payment_status", "unpaid")
        .eq("payment_method", "cod")
        .neq("status", "cancelled")
        .limit(500),
    ]);

  if (shippedRes.error) throw new Error(`dashboard shipped failed: ${shippedRes.error.message}`);
  if (newOpenRes.error) throw new Error(`dashboard new open failed: ${newOpenRes.error.message}`);
  if (preparingRes.error) throw new Error(`dashboard preparing failed: ${preparingRes.error.message}`);
  const pipeline = {
    new: newOpenRes.count ?? 0,
    preparing: preparingRes.count ?? 0,
    shipped: shippedRes.count ?? 0,
  };

  for (const [name, res] of [
    ["trend", trendRes],
    ["top products", topRes],
    ["pending captures", pendingRes],
    ["stuck orders", stuckRes],
    ["unpaid orders", unpaidRes],
    ["paid orders", paidRes],
    ["cod orders", codRes],
  ] as const) {
    if (res.error) throw new Error(`dashboard ${name} failed: ${res.error.message}`);
  }

  const [paidTotals, codTotals] = await Promise.all([
    fetchOrderTotals(sid, (paidRes.data ?? []).map((r) => r.id)),
    fetchOrderTotals(sid, (codRes.data ?? []).map((r) => r.id)),
  ]);

  const byDate = new Map<string, number>();
  for (const row of trendRes.data ?? []) byDate.set(row.cairo_date, Number(row.orders_count ?? 0));
  const trend14 = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysToKey(startKey, i);
    return { date, orders: byDate.get(date) ?? 0 };
  });

  const productMap = new Map<string, number>();
  for (const row of topRes.data ?? []) {
    productMap.set(row.name, (productMap.get(row.name) ?? 0) + Number(row.quantity_sold ?? 0));
  }
  const topProducts14 = [...productMap.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const nameOf = (c: { id: string; name: string | null } | null) => c?.name ?? "";
  const attention: DashboardData["attention"] = [];
  for (const c of pendingRes.data ?? []) {
    const isOld = c.created_at < twoHoursAgoIso;
    if (isOld) {
      attention.push({
        kind: "awaiting_reply",
        captureId: c.id,
        title: c.raw_text?.split("\n")[0]?.slice(0, 60) ?? "",
        detail: c.source,
        href: `/inbox/${c.id}/review`,
        at: c.created_at,
      });
    }
  }
  for (const c of (pendingRes.data ?? []).filter((x) => x.created_at >= twoHoursAgoIso).slice(0, 5)) {
    attention.push({
      kind: "draft",
      captureId: c.id,
      title: c.raw_text?.split("\n")[0]?.slice(0, 60) ?? "",
      detail: c.source,
      href: `/inbox/${c.id}/review`,
      at: c.created_at,
    });
  }
  for (const o of stuckRes.data ?? []) {
    const cust = (o as unknown as { customer: { id: string; name: string | null } | null }).customer;
    attention.push({
      kind: "stuck",
      orderId: o.id,
      customerId: cust?.id ?? null,
      title: nameOf(cust),
      detail: o.status,
      href: `/orders/${o.id}`,
      at: o.updated_at,
    });
  }
  for (const o of unpaidRes.data ?? []) {
    const cust = (o as unknown as { customer: { id: string; name: string | null } | null }).customer;
    attention.push({
      kind: "unpaid",
      orderId: o.id,
      customerId: cust?.id ?? null,
      title: nameOf(cust),
      detail: o.status,
      href: `/orders/${o.id}`,
      at: o.created_at,
    });
  }

  return {
    awaitingConfirmation,
    pipeline,
    stuckCount: stuckRes.count ?? 0,
    unpaidCount: unpaidRes.count ?? 0,
    collectedToday: [...paidTotals.values()].reduce((sum, t) => sum + Number(t?.total ?? 0), 0),
    codOutstanding: codRowsSum(codTotals),
    codCount: (codRes.data ?? []).length,
    attention,
    trend14,
    topProducts14,
  };

  function codRowsSum(map: Map<string, OrderTotal>): number {
    let sum = 0;
    for (const t of map.values()) sum += Number(t?.total ?? 0);
    return sum;
  }
}

// ------------------------------------------------------------------ retention

/** Media rows past their retention window: confirmed captures keep media for
 *  7 days after confirmation; pending/discarded captures for 30 days. This is
 *  a cross-seller cron query; it is the only read not scoped to one seller. */
export async function listCaptureMediaDueForRetention(
  confirmedBeforeIso: string,
  staleBeforeIso: string,
  limit = 500,
): Promise<Array<{ id: string; seller_id: string; media_path: string }>> {
  const client = db();
  const [confirmed, unconfirmed] = await Promise.all([
    client
      .from("captures")
      .select("id, seller_id, media_path")
      .eq("status", "confirmed")
      .lt("confirmed_at", confirmedBeforeIso)
      .not("media_path", "is", null)
      .limit(limit),
    client
      .from("captures")
      .select("id, seller_id, media_path")
      .in("status", ["pending", "discarded"])
      .lt("created_at", staleBeforeIso)
      .not("media_path", "is", null)
      .limit(limit),
  ]);
  if (confirmed.error) throw new Error(`retention confirmed query failed: ${confirmed.error.message}`);
  if (unconfirmed.error) throw new Error(`retention stale query failed: ${unconfirmed.error.message}`);
  const rows = [...(confirmed.data ?? []), ...(unconfirmed.data ?? [])];
  return rows
    .filter((r): r is { id: string; seller_id: string; media_path: string } => Boolean(r.media_path))
    .map((r) => ({ id: r.id, seller_id: r.seller_id, media_path: r.media_path }));
}
