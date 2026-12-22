import "server-only";
import type { Json, TablesInsert } from "@/lib/database.types";
import type { WhatsAppWorkerStatus } from "@/lib/whatsapp";
import { cleanText, normalizePhoneE164 } from "@/lib/phone";
import { matchCatalogProduct } from "@/lib/catalog";
import { parseMessageTemplates } from "@/lib/notifier";
import { monthKey } from "@/lib/usage";
import { db, requireSellerId } from "./client";
import { toCaptureRecord } from "./queries";
import {
  CaptureIdSchema,
  CaptureSourceSchema,
  ConfirmCaptureInputSchema,
  CustomerIdSchema,
  OrderIdSchema,
  normalizePaymentMethodCode,
  OrderStatusSchema,
  PaymentStatusSchema,
  ProductIdSchema,
  ProductInputSchema,
  ProductUpdateSchema,
  SellerSetupInputSchema,
  STATUS_FLOW,
  UpdateCustomerInputSchema,
  UpdateOrderInputSchema,
  UpdateOrderItemInputSchema,
  type ConfirmCaptureInput,
  type CreateSellerInput,
  type OrderStatus,
  type ProductInput,
  type ProductUpdateInput,
  type UpdateCustomerInput,
  type UpdateOrderInput,
  type UpdateOrderItemInput,
} from "./schemas";
import type { CaptureRecord, Product, Seller, StoredExtraction } from "./types";

/**
 * Write side of the v2 data-access layer. Every mutation is scoped to the
 * seller id from the authenticated session. Deletion rules live in the schema
 * (order -> items/history CASCADE, customer with orders RESTRICT, capture
 * delete -> order.source_capture_id SET NULL); callers surface those errors.
 */

// ------------------------------------------------------------------- sellers

export async function createSellerForClerk(
  clerkUserId: string,
  clerkOrgId: string | null,
  rawInput: CreateSellerInput,
): Promise<Seller> {
  if (!clerkUserId) throw new Error("clerk_user_id_required");
  const input = SellerSetupInputSchema.parse(rawInput);
  const { data, error } = await db()
    .from("sellers")
    .insert({
      clerk_user_id: clerkUserId,
      clerk_org_id: clerkOrgId,
      name: input.name,
      language: input.language,
      currency: input.currency,
      message_templates: input.message_templates as unknown as Json,
    })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("seller_exists");
    throw new Error(`seller create failed: ${error.message}`);
  }
  return data as unknown as Seller;
}

/** Store the editable WhatsApp templates (known keys only, defaults fill blanks). */
export async function updateSellerMessageTemplates(
  sellerId: string,
  rawTemplates: Record<string, string>,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  const templates = parseMessageTemplates(rawTemplates);
  const { data, error } = await db()
    .from("sellers")
    .update({ message_templates: templates as unknown as Json })
    .eq("id", sid)
    .select("id");
  if (error) throw new Error(`seller templates update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("seller_not_found");
}

// ------------------------------------------------------------------ customers

interface MatchedCustomer {
  customerId: string;
  created: boolean;
}

/** Match or create a Customer by normalized phone within one Seller
 *  (unique (seller_id, phone_e164)). The confirmed form is human-reviewed, so
 *  its name wins over a stale directory name (e.g. an old WhatsApp profile
 *  name saved on a previous order); a blank address only fills a missing one.
 *  Returns null when there is no usable phone, so an order can exist without
 *  a customer link. */
async function matchOrCreateCustomer(
  sellerId: string,
  input: { name: string | null; phoneE164: string | null; address: string | null },
): Promise<MatchedCustomer | null> {
  if (!input.phoneE164) return null;
  const client = db();
  const { data: existing, error: findErr } = await client
    .from("customers")
    .select("id, name, default_address")
    .eq("seller_id", sellerId)
    .eq("phone_e164", input.phoneE164)
    .maybeSingle();
  if (findErr) throw new Error(`customer lookup failed: ${findErr.message}`);

  if (existing) {
    const patch: { name?: string; default_address?: string } = {};
    const name = cleanText(input.name);
    const address = cleanText(input.address);
    if (name && name !== existing.name) patch.name = name;
    if (!existing.default_address && address) patch.default_address = address;
    if (Object.keys(patch).length > 0) {
      const { error: uErr } = await client
        .from("customers")
        .update(patch)
        .eq("id", existing.id)
        .eq("seller_id", sellerId);
      if (uErr) throw new Error(`customer update failed: ${uErr.message}`);
    }
    return { customerId: existing.id, created: false };
  }

  const { data, error } = await client
    .from("customers")
    .insert({
      seller_id: sellerId,
      name: cleanText(input.name),
      phone_e164: input.phoneE164,
      default_address: cleanText(input.address),
    })
    .select("id")
    .single();
  if (error) {
    // 23505 = a concurrent confirm created this customer first: reuse it.
    if (error.code === "23505") {
      const { data: raced } = await client
        .from("customers")
        .select("id")
        .eq("seller_id", sellerId)
        .eq("phone_e164", input.phoneE164)
        .maybeSingle();
      if (raced) return { customerId: raced.id, created: false };
    }
    throw new Error(`customer create failed: ${error.message}`);
  }
  return { customerId: data.id, created: true };
}

export async function updateCustomer(
  sellerId: string,
  customerId: string,
  rawInput: UpdateCustomerInput,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  CustomerIdSchema.parse(customerId);
  const input = UpdateCustomerInputSchema.parse(rawInput);
  const patch: {
    name?: string | null;
    default_address?: string | null;
    notes?: string | null;
    tags?: string[];
  } = {};
  if (input.name !== undefined) patch.name = cleanText(input.name);
  if (input.default_address !== undefined) {
    patch.default_address = cleanText(input.default_address);
  }
  if (input.notes !== undefined) patch.notes = cleanText(input.notes);
  if (input.tags !== undefined) {
    patch.tags = [...new Set(input.tags.map((t) => cleanText(t) ?? "").filter(Boolean))].slice(0, 20);
  }
  if (Object.keys(patch).length === 0) return;

  const { data, error } = await db()
    .from("customers")
    .update(patch)
    .eq("id", customerId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`customer update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("customer_not_found");
}

/** Deleting a customer with orders is blocked by the orders_customer_fk
 *  (ON DELETE RESTRICT); map the FK violation to a code the UI explains. */
export async function deleteCustomer(sellerId: string, customerId: string): Promise<void> {
  const sid = requireSellerId(sellerId);
  CustomerIdSchema.parse(customerId);
  const { data, error } = await db()
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("seller_id", sid)
    .select("id");
  if (error) {
    if (error.code === "23503") throw new Error("customer_has_orders");
    throw new Error(`customer delete failed: ${error.message}`);
  }
  if (!data || data.length === 0) throw new Error("customer_not_found");
}

// ------------------------------------------------------------------ captures

/** Recent identical pending text capture (retry / double-tap dedupe). */
export async function findRecentPendingTextCapture(
  sellerId: string,
  text: string,
  sinceIso: string,
): Promise<CaptureRecord | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("captures")
    .select("id, seller_id, source, raw_text, media_path, extraction, status, confirmed_at, created_at")
    .eq("seller_id", sid)
    .eq("status", "pending")
    .eq("raw_text", text)
    .gte("created_at", sinceIso)
    .not("extraction", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`capture dedupe lookup failed: ${error.message}`);
  return data ? toCaptureRecord(data) : null;
}

/** Recent identical pending media capture: `mediaPrefix` is
 *  `${sellerId}/${sha256Prefix}-`. */
export async function findRecentPendingMediaCapture(
  sellerId: string,
  mediaPrefix: string,
): Promise<CaptureRecord | null> {
  const sid = requireSellerId(sellerId);
  const { data, error } = await db()
    .from("captures")
    .select("id, seller_id, source, raw_text, media_path, extraction, status, confirmed_at, created_at")
    .eq("seller_id", sid)
    .eq("status", "pending")
    .like("media_path", `${mediaPrefix}%`)
    .not("extraction", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`capture dedupe lookup failed: ${error.message}`);
  return data ? toCaptureRecord(data) : null;
}

export async function insertPendingCapture(
  sellerId: string,
  input: { source: string; raw_text: string | null; media_path: string | null },
): Promise<{ id: string }> {
  const sid = requireSellerId(sellerId);
  const source = CaptureSourceSchema.parse(input.source);
  const { data, error } = await db()
    .from("captures")
    .insert({
      seller_id: sid,
      source,
      raw_text: input.raw_text,
      media_path: input.media_path,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) throw new Error(`capture create failed: ${error.message}`);
  return { id: data.id };
}

export async function setCaptureExtraction(
  sellerId: string,
  captureId: string,
  extraction: StoredExtraction,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  CaptureIdSchema.parse(captureId);
  const { data, error } = await db()
    .from("captures")
    .update({ extraction: extraction as unknown as Json })
    .eq("id", captureId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`capture extraction update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("capture_not_found");
}

export async function uploadCaptureMedia(
  path: string,
  bytes: Uint8Array,
  mimeType: string,
): Promise<void> {
  const { error } = await db()
    .storage.from("inbox-media")
    .upload(path, bytes, { contentType: mimeType, upsert: false });
  if (error) throw new Error(`media upload failed: ${error.message}`);
}

export async function removeCaptureMediaObjects(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await db().storage.from("inbox-media").remove(paths);
  if (error) throw new Error(`media delete failed: ${error.message}`);
}

/** Discarding a pending capture never touches confirmed orders: the update is
 *  conditional on status = 'pending' and orders.source_capture_id is only
 *  cleared when the capture row itself is deleted. */
export async function discardCapture(sellerId: string, captureId: string): Promise<void> {
  const sid = requireSellerId(sellerId);
  CaptureIdSchema.parse(captureId);
  const { data, error } = await db()
    .from("captures")
    .update({ status: "discarded" })
    .eq("id", captureId)
    .eq("seller_id", sid)
    .eq("status", "pending")
    .select("id");
  if (error) throw new Error(`capture discard failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("capture_not_pending");
}

/**
 * Confirm a pending capture -> order + items + opening history row, match or
 * create the customer by normalized phone, link source_capture_id, mark the
 * capture confirmed. One order per capture is enforced by the unique index
 * orders_source_capture_unique; a concurrent double-confirm loses cleanly.
 */
export async function confirmCapture(
  sellerId: string,
  actorClerkId: string,
  rawInput: ConfirmCaptureInput,
): Promise<{ orderId: string; customerId: string | null }> {
  const sid = requireSellerId(sellerId);
  if (!actorClerkId) throw new Error("actor_required");
  const input = ConfirmCaptureInputSchema.parse(rawInput);

  const phoneE164 = normalizePhoneE164(input.phone);
  if (input.phone && cleanText(input.phone) && !phoneE164) {
    throw new Error("invalid_phone");
  }

  const client = db();
  const { data: capture, error: cErr } = await client
    .from("captures")
    .select("id, status")
    .eq("id", input.captureId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (cErr) throw new Error(`capture lookup failed: ${cErr.message}`);
  if (!capture) throw new Error("capture_not_found");
  if (capture.status !== "pending") throw new Error("capture_not_pending");

  // A missing line price (bulk confirm sends what the extractor read, and
  // extraction has no money) is filled from the seller's catalog. If an item
  // still has no price, refuse rather than write a zero-total order.
  const resolvedPrices = new Map<number, number>();
  if (input.items.some((i) => i.unit_price == null)) {
    const { data: productRows, error: pErr } = await client
      .from("products")
      .select("id, name, aliases, price")
      .eq("seller_id", sid)
      .eq("active", true);
    if (pErr) throw new Error(`catalog lookup failed: ${pErr.message}`);
    const catalog = (productRows ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      aliases: (p.aliases ?? []) as string[],
      price: Number(p.price),
    }));
    const unpriced: string[] = [];
    input.items.forEach((item, index) => {
      if (item.unit_price != null) return;
      const match = matchCatalogProduct(item.name, catalog);
      if (match) resolvedPrices.set(index, match.product.price);
      else unpriced.push(item.name);
    });
    if (unpriced.length > 0) throw new Error("unpriced_items");
  }

  const customer = await matchOrCreateCustomer(sid, {
    name: input.customer_name,
    phoneE164,
    address: input.address,
  });
  const customerId = customer?.customerId ?? null;

  let orderId: string | null = null;
  try {
    const { data: order, error: oErr } = await client
      .from("orders")
      .insert({
        seller_id: sid,
        customer_id: customerId,
        status: "new",
        delivery_fee: input.delivery_fee,
        notes: cleanText(input.delivery_notes),
        payment_method:
          input.payment_method_code ?? normalizePaymentMethodCode(input.payment_hint),
        delivery_date: input.delivery_date ?? null,
        source_capture_id: input.captureId,
      })
      .select("id")
      .single();
    if (oErr) {
      // 23505 = orders_source_capture_unique: a concurrent confirm won.
      if (oErr.code === "23505") throw new Error("capture_not_pending");
      throw new Error(`order create failed: ${oErr.message}`);
    }
    orderId = order.id;

    if (input.items.length > 0) {
      const { error: iErr } = await client.from("order_items").insert(
        input.items.map((i, index) => ({
          order_id: order.id,
          seller_id: sid,
          name: cleanText(i.name) ?? i.name,
          quantity: i.quantity,
          variant: cleanText(i.variant),
          unit_price: i.unit_price ?? resolvedPrices.get(index) ?? 0,
        })),
      );
      if (iErr) throw new Error(`order_items create failed: ${iErr.message}`);
    }

    const { error: hErr } = await client.from("order_status_history").insert({
      order_id: order.id,
      seller_id: sid,
      from_status: null,
      to_status: "new",
      actor_id: actorClerkId,
    });
    if (hErr) throw new Error(`order history create failed: ${hErr.message}`);

    const { data: confirmed, error: uErr } = await client
      .from("captures")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("id", input.captureId)
      .eq("seller_id", sid)
      .eq("status", "pending")
      .select("id");
    if (uErr) throw new Error(`capture confirm failed: ${uErr.message}`);
    if (!confirmed || confirmed.length === 0) throw new Error("capture_not_pending");
  } catch (e) {
    // Best-effort compensation: no half-written orders on the board, and no
    // orphan customer if this confirm was the one that created it.
    if (orderId) {
      await client.from("orders").delete().eq("id", orderId).eq("seller_id", sid);
    }
    if (customer?.created) {
      try {
        const { data: stillUsed } = await client
          .from("orders")
          .select("id")
          .eq("customer_id", customer.customerId)
          .eq("seller_id", sid)
          .limit(1)
          .maybeSingle();
        if (!stillUsed) {
          await client
            .from("customers")
            .delete()
            .eq("id", customer.customerId)
            .eq("seller_id", sid);
        }
      } catch {
        // Cleanup is best-effort; never mask the original failure.
      }
    }
    throw e;
  }

  // Quota bookkeeping must not fail a committed order.
  await incrementUsage(sid, { ordersCreated: 1 }).catch((err) => {
    console.error("usage increment failed", err);
  });
  return { orderId: orderId as string, customerId };
}

// -------------------------------------------------------------------- orders

export async function transitionOrder(
  sellerId: string,
  actorClerkId: string,
  orderId: string,
  to: OrderStatus,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  if (!actorClerkId) throw new Error("actor_required");
  OrderIdSchema.parse(orderId);
  const toStatus = OrderStatusSchema.parse(to);
  const client = db();

  const { data: order, error } = await client
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`order lookup failed: ${error.message}`);
  if (!order) throw new Error("order_not_found");

  const from = order.status as OrderStatus;
  if (!STATUS_FLOW[from]?.includes(toStatus)) {
    throw new Error(`invalid_transition:${from}->${toStatus}`);
  }

  // Conditional on the status we read: a concurrent transition wins and this
  // update matches 0 rows instead of silently overwriting it.
  const { data: updated, error: uErr } = await client
    .from("orders")
    .update({ status: toStatus })
    .eq("id", orderId)
    .eq("seller_id", sid)
    .eq("status", from)
    .select("id");
  if (uErr) throw new Error(`transition failed: ${uErr.message}`);
  if (!updated || updated.length === 0) {
    throw new Error(`invalid_transition:${from}->${toStatus}`);
  }

  const { error: hErr } = await client.from("order_status_history").insert({
    order_id: orderId,
    seller_id: sid,
    from_status: from,
    to_status: toStatus,
    actor_id: actorClerkId,
  });
  if (hErr) {
    // Compensate: never leave a status change without its history row.
    await client
      .from("orders")
      .update({ status: from })
      .eq("id", orderId)
      .eq("seller_id", sid)
      .eq("status", toStatus);
    throw new Error(`order history create failed: ${hErr.message}`);
  }
}

/** Force a status change (undo only): bypasses STATUS_FLOW, still writes history. */
export async function forceTransitionOrder(
  sellerId: string,
  actorClerkId: string,
  orderId: string,
  to: OrderStatus,
): Promise<string> {
  const sid = requireSellerId(sellerId);
  if (!actorClerkId) throw new Error("actor_required");
  OrderIdSchema.parse(orderId);
  const toStatus = OrderStatusSchema.parse(to);
  const client = db();
  const { data: order, error } = await client
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (error) throw new Error(`order lookup failed: ${error.message}`);
  if (!order) throw new Error("order_not_found");
  const from = order.status as OrderStatus;
  if (from === toStatus) return from;
  const { data: updated, error: uErr } = await client
    .from("orders")
    .update({ status: toStatus })
    .eq("id", orderId)
    .eq("seller_id", sid)
    .eq("status", from)
    .select("id");
  if (uErr) throw new Error(`transition failed: ${uErr.message}`);
  if (!updated || updated.length === 0) throw new Error(`invalid_transition:${from}->${toStatus}`);
  const { error: hErr } = await client.from("order_status_history").insert({
    order_id: orderId,
    seller_id: sid,
    from_status: from,
    to_status: toStatus,
    actor_id: actorClerkId,
  });
  if (hErr) {
    await client
      .from("orders")
      .update({ status: from })
      .eq("id", orderId)
      .eq("seller_id", sid)
      .eq("status", toStatus);
    throw new Error(`order history create failed: ${hErr.message}`);
  }
  return from;
}

export async function updateOrder(
  sellerId: string,
  orderId: string,
  rawInput: UpdateOrderInput,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  OrderIdSchema.parse(orderId);
  const input = UpdateOrderInputSchema.parse(rawInput);
  const patch: {
    delivery_fee?: number;
    notes?: string | null;
    payment_method?: string | null;
    payment_status?: string;
    paid_at?: string | null;
    delivery_date?: string | null;
  } = {};
  if (input.delivery_fee !== undefined) patch.delivery_fee = input.delivery_fee;
  if (input.notes !== undefined) patch.notes = cleanText(input.notes);
  if (input.payment_method !== undefined) {
    patch.payment_method = cleanText(input.payment_method);
  }
  if (input.payment_status !== undefined) {
    patch.payment_status = input.payment_status;
    patch.paid_at =
      input.paid_at !== undefined
        ? input.paid_at
        : input.payment_status === "paid"
          ? new Date().toISOString()
          : null;
  } else if (input.paid_at !== undefined) {
    patch.paid_at = input.paid_at;
  }
  if (input.delivery_date !== undefined) patch.delivery_date = input.delivery_date;
  if (Object.keys(patch).length === 0) return;

  const { data, error } = await db()
    .from("orders")
    .update(patch)
    .eq("id", orderId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`order update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("order_not_found");
}

export async function updateOrderItem(
  sellerId: string,
  orderId: string,
  itemId: string,
  rawInput: UpdateOrderItemInput,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  OrderIdSchema.parse(orderId);
  OrderIdSchema.parse(itemId);
  const input = UpdateOrderItemInputSchema.parse(rawInput);
  const patch: {
    name?: string;
    quantity?: number;
    variant?: string | null;
    unit_price?: number;
  } = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.quantity !== undefined) patch.quantity = input.quantity;
  if (input.variant !== undefined) patch.variant = cleanText(input.variant);
  if (input.unit_price !== undefined) patch.unit_price = input.unit_price;
  if (Object.keys(patch).length === 0) return;

  const { data, error } = await db()
    .from("order_items")
    .update(patch)
    .eq("id", itemId)
    .eq("order_id", orderId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`order item update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("order_item_not_found");
}

/** Deleting an order cascades to order_items and order_status_history via the
 *  composite FKs. The source capture stays (its source_capture_id link is on
 *  the deleted order). */
export async function deleteOrder(sellerId: string, orderId: string): Promise<boolean> {
  const sid = requireSellerId(sellerId);
  OrderIdSchema.parse(orderId);
  const { data, error } = await db()
    .from("orders")
    .delete()
    .eq("id", orderId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`order delete failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}


// ------------------------------------------------------------- dashboard ops

/** Mark an order paid/unpaid. Paid stamps paid_at=now unless provided. */
export async function setOrderPayment(
  sellerId: string,
  orderId: string,
  rawStatus: string,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  OrderIdSchema.parse(orderId);
  const status = PaymentStatusSchema.parse(rawStatus);
  const patch: { payment_status: string; paid_at: string | null } = {
    payment_status: status,
    paid_at: status === "paid" ? new Date().toISOString() : null,
  };
  const { data, error } = await db()
    .from("orders")
    .update(patch)
    .eq("id", orderId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`order payment update failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("order_not_found");
}

/** Bulk status move: attempts each transition, reports per-order failures. */
export async function bulkTransitionOrders(
  sellerId: string,
  actorClerkId: string,
  orderIds: string[],
  to: OrderStatus,
): Promise<{ ok: string[]; failed: Array<{ id: string; error: string }> }> {
  const target = OrderStatusSchema.parse(to);
  const ok: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];
  for (const id of [...new Set(orderIds)].slice(0, 100)) {
    try {
      OrderIdSchema.parse(id);
      await transitionOrder(sellerId, actorClerkId, id, target);
      ok.push(id);
    } catch (e) {
      failed.push({ id, error: e instanceof Error ? e.message : "unknown" });
    }
  }
  return { ok, failed };
}

/** Undo a discard: discarded -> pending. */
export async function restoreCapture(sellerId: string, captureId: string): Promise<void> {
  const sid = requireSellerId(sellerId);
  CaptureIdSchema.parse(captureId);
  const { data, error } = await db()
    .from("captures")
    .update({ status: "pending" })
    .eq("id", captureId)
    .eq("seller_id", sid)
    .eq("status", "discarded")
    .select("id");
  if (error) throw new Error(`capture restore failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("capture_not_discarded");
}

/** Undo a confirm: delete the created order and return capture to pending. */
export async function unconfirmCapture(
  sellerId: string,
  captureId: string,
): Promise<{ orderId: string | null }> {
  const sid = requireSellerId(sellerId);
  CaptureIdSchema.parse(captureId);
  const client = db();
  const { data: order, error: oErr } = await client
    .from("orders")
    .select("id, status")
    .eq("seller_id", sid)
    .eq("source_capture_id", captureId)
    .maybeSingle();
  if (oErr) throw new Error(`unconfirm lookup failed: ${oErr.message}`);
  if (!order) throw new Error("order_not_found");
  if (order.status !== "new") throw new Error("order_not_new");
  const { error: dErr } = await client
    .from("orders")
    .delete()
    .eq("id", order.id)
    .eq("seller_id", sid);
  if (dErr) throw new Error(`unconfirm delete failed: ${dErr.message}`);
  const { data, error } = await client
    .from("captures")
    .update({ status: "pending", confirmed_at: null })
    .eq("id", captureId)
    .eq("seller_id", sid)
    .eq("status", "confirmed")
    .select("id");
  if (error) throw new Error(`unconfirm capture failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("capture_not_confirmed");
  return { orderId: order.id };
}

/** Reorder shortcut: prefilled pending capture from the customer's last order. */
export async function createReorderCapture(
  sellerId: string,
  customerId: string,
): Promise<{ captureId: string }> {
  const sid = requireSellerId(sellerId);
  CustomerIdSchema.parse(customerId);
  const client = db();
  const { data: customer, error: cErr } = await client
    .from("customers")
    .select("id, name, phone_e164, default_address")
    .eq("id", customerId)
    .eq("seller_id", sid)
    .maybeSingle();
  if (cErr) throw new Error(`reorder customer failed: ${cErr.message}`);
  if (!customer) throw new Error("customer_not_found");
  const { data: lastOrder, error: oErr } = await client
    .from("orders")
    .select(
      "id, notes, payment_method, delivery_fee, items:order_items(name, quantity, variant, unit_price)",
    )
    .eq("seller_id", sid)
    .eq("customer_id", customerId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (oErr) throw new Error(`reorder order failed: ${oErr.message}`);
  if (!lastOrder) throw new Error("no_previous_order");

  const rawItems = (lastOrder.items ?? []) as Array<{
    name: string;
    quantity: number | null;
    variant: string | null;
    unit_price: number | null;
  }>;
  const lines = rawItems.map(
    (i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} ×${Number(i.quantity ?? 1)}`,
  );
  const rawText = [
    customer.name ?? "",
    customer.phone_e164,
    ...lines,
    customer.default_address ?? "",
  ]
    .filter(Boolean)
    .join("\n");

  const extraction: StoredExtraction = {
    draft: {
      customer_name: customer.name,
      phone: customer.phone_e164,
      address: customer.default_address,
      items: rawItems.map((i) => ({
        name: i.name,
        quantity: Number(i.quantity ?? 1),
        variant: i.variant,
      })),
      delivery_notes: lastOrder.notes,
      payment_hint: lastOrder.payment_method,
      confidence: {},
      missing_fields: [],
    },
    phoneE164: customer.phone_e164,
    highlightedFields: [],
    extractionSource: "manual",
  };

  const { data, error } = await client
    .from("captures")
    .insert({
      seller_id: sid,
      source: "text",
      raw_text: rawText,
      status: "pending",
      extraction: extraction as unknown as Json,
    })
    .select("id")
    .single();
  if (error) throw new Error(`reorder capture create failed: ${error.message}`);
  return { captureId: data.id };
}

// ------------------------------------------------------------------ products

function cleanAliases(aliases: string[]): string[] {
  return [...new Set(aliases.map((a) => a.trim()).filter(Boolean))].slice(0, 20);
}

export async function createProduct(
  sellerId: string,
  rawInput: ProductInput,
): Promise<Product> {
  const sid = requireSellerId(sellerId);
  const input = ProductInputSchema.parse(rawInput);
  const { data, error } = await db()
    .from("products")
    .insert({
      seller_id: sid,
      name: input.name,
      aliases: cleanAliases(input.aliases),
      price: input.price,
      active: input.active,
    })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("product_exists");
    throw new Error(`product create failed: ${error.message}`);
  }
  return data as unknown as Product;
}

export async function updateProduct(
  sellerId: string,
  productId: string,
  rawInput: ProductUpdateInput,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  ProductIdSchema.parse(productId);
  const input = ProductUpdateSchema.parse(rawInput);
  const patch: {
    name?: string;
    aliases?: string[];
    price?: number;
    active?: boolean;
  } = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.aliases !== undefined) patch.aliases = cleanAliases(input.aliases);
  if (input.price !== undefined) patch.price = input.price;
  if (input.active !== undefined) patch.active = input.active;
  if (Object.keys(patch).length === 0) return;

  const { data, error } = await db()
    .from("products")
    .update(patch)
    .eq("id", productId)
    .eq("seller_id", sid)
    .select("id");
  if (error) {
    if (error.code === "23505") throw new Error("product_exists");
    throw new Error(`product update failed: ${error.message}`);
  }
  if (!data || data.length === 0) throw new Error("product_not_found");
}

export async function deleteProduct(sellerId: string, productId: string): Promise<void> {
  const sid = requireSellerId(sellerId);
  ProductIdSchema.parse(productId);
  const { data, error } = await db()
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("seller_id", sid)
    .select("id");
  if (error) throw new Error(`product delete failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error("product_not_found");
}

// ---------------------------------------------------------------------- usage

export async function getMonthlyAiCalls(sellerId: string): Promise<number> {
  const sid = requireSellerId(sellerId);
  const { data } = await db()
    .from("usage_counters")
    .select("ai_calls")
    .eq("seller_id", sid)
    .eq("month", monthKey())
    .maybeSingle();
  return Number(data?.ai_calls ?? 0);
}

export async function incrementUsage(
  sellerId: string,
  patch: { aiCalls?: number; ordersCreated?: number },
): Promise<void> {
  const sid = requireSellerId(sellerId);
  const month = monthKey();
  // Atomic RPC (migration 20261218000002). Fall back to read-then-upsert if
  // the function is absent so capture never breaks.
  const { error: rpcError } = await db().rpc("increment_usage", {
    p_seller_id: sid,
    p_month: month,
    p_ai_calls: patch.aiCalls ?? 0,
    p_orders_created: patch.ordersCreated ?? 0,
  });
  if (!rpcError) return;

  const client = db();
  const { data } = await client
    .from("usage_counters")
    .select("ai_calls, orders_created")
    .eq("seller_id", sid)
    .eq("month", month)
    .maybeSingle();
  const { error } = await client.from("usage_counters").upsert(
    {
      seller_id: sid,
      month,
      ai_calls: (data?.ai_calls ?? 0) + (patch.aiCalls ?? 0),
      orders_created: (data?.orders_created ?? 0) + (patch.ordersCreated ?? 0),
    },
    { onConflict: "seller_id,month" },
  );
  if (error) throw new Error(`usage update failed: ${error.message}`);
}

// ------------------------------------------------------------------ retention

export async function clearCaptureMedia(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await db().from("captures").update({ media_path: null }).in("id", ids);
  if (error) throw new Error(`capture media clear failed: ${error.message}`);
}

// ------------------------------------------------------------------ whatsapp

/**
 * Upsert the worker's latest connection report. `last_seen_at` uses the
 * server's clock (never the worker's) so a skewed worker cannot fake a
 * heartbeat. `connected_at` marks the start of the current connection rather
 * than every heartbeat, and a later report that omits the phone keeps the last
 * known number. `qr_code` is stored only while the worker waits for a scan and
 * cleared on every other status, so a linked device never leaves a QR behind.
 */
export async function recordWhatsAppStatus(
  sellerId: string,
  status: WhatsAppWorkerStatus,
  phoneE164: string | null,
  qrCode: string | null = null,
): Promise<void> {
  const sid = requireSellerId(sellerId);
  const now = new Date().toISOString();
  const { data: existing, error: readError } = await db()
    .from("whatsapp_connections")
    .select("status")
    .eq("seller_id", sid)
    .maybeSingle();
  if (readError) throw new Error(`whatsapp status read failed: ${readError.message}`);

  const row: TablesInsert<"whatsapp_connections"> = {
    seller_id: sid,
    status,
    last_seen_at: now,
    qr_code: status === "qr_pending" ? qrCode : null,
    ...(phoneE164 ? { phone_e164: phoneE164 } : {}),
    ...(status === "connected" && existing?.status !== "connected" ? { connected_at: now } : {}),
  };
  const { error } = await db().from("whatsapp_connections").upsert(row, { onConflict: "seller_id" });
  if (error) throw new Error(`whatsapp status write failed: ${error.message}`);
}
