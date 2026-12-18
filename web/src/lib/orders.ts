import { z } from "zod";
import { createServiceClient } from "./supabase";
import { matchOrCreateCustomer } from "./customers";
import { cleanText, normalizePhoneE164 } from "./phone";
import { incrementUsage } from "./usage";

export const OrderStatusSchema = z.enum(["new", "preparing", "shipped", "delivered", "cancelled"]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

/** Allowed transitions (MVP board). Delivered/Cancelled are terminal. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const ConfirmOrderInputSchema = z.object({
  inboxItemId: z.string().uuid(),
  customer_name: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  items: z
    .array(
      z.object({
        name: z.string().min(1),
        quantity: z.number().int().positive().nullable().default(1),
        variant: z.string().nullable().default(null),
      }),
    )
    .default([]),
  delivery_notes: z.string().nullable().default(null),
  payment_hint: z.string().nullable().default(null),
  total: z.number().nonnegative().nullable().default(null),
});
export type ConfirmOrderInput = z.infer<typeof ConfirmOrderInputSchema>;

/**
 * Confirm a Draft -> Order (+ items + opening event), link/create Customer,
 * mark the Inbox Item confirmed. Human-in-the-loop: only called from the
 * Owner's explicit confirm action (ADR-0001).
 */
export async function confirmDraft(
  businessId: string,
  actorId: string,
  input: ConfirmOrderInput,
): Promise<{ orderId: string; customerId: string | null }> {
  const supabase = createServiceClient();
  const phoneE164 = normalizePhoneE164(input.phone);
  if (input.phone && cleanText(input.phone) && !phoneE164) {
    throw new Error("invalid_phone");
  }

  const { data: inbox } = await supabase
    .from("inbox_items")
    .select("id, business_id, status")
    .eq("id", input.inboxItemId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (!inbox || inbox.status !== "draft") throw new Error("inbox_item_not_draft");

  const customer = await matchOrCreateCustomer(businessId, {
    name: input.customer_name,
    phoneE164,
    address: input.address,
  });
  const customerId = customer?.customerId ?? null;

  let orderId: string | null = null;
  try {
    const { data: order, error: oErr } = await supabase
      .from("orders")
      .insert({
        business_id: businessId,
        customer_id: customerId,
        status: "new",
        address: cleanText(input.address),
        // Items carry no prices in MVP (no catalog until P1): total is
        // Owner-entered or null — never computed from AI output (OQ9).
        total: input.total,
        payment_method: cleanText(input.payment_hint),
        notes: cleanText(input.delivery_notes),
        source_inbox_id: input.inboxItemId,
      })
      .select("id")
      .single();
    // 23505 = orders_source_inbox_unique: a concurrent confirm already won.
    if (oErr) {
      if ((oErr as { code?: string }).code === "23505") throw new Error("inbox_item_not_draft");
      throw new Error(`order create failed: ${oErr.message}`);
    }
    orderId = order.id as string;
    if (input.items.length > 0) {
      const { error: iErr } = await supabase.from("order_items").insert(
        input.items.map((i) => ({
          order_id: orderId,
          name: cleanText(i.name) ?? i.name,
          quantity: i.quantity ?? 1,
          variant: cleanText(i.variant),
        })),
      );
      if (iErr) throw new Error(`order_items create failed: ${iErr.message}`);
    }

    const { error: eErr } = await supabase.from("order_events").insert({
      order_id: orderId,
      from_status: null,
      to_status: "new",
      actor_id: actorId,
    });
    if (eErr) throw new Error(`order_event create failed: ${eErr.message}`);

    const { data: confirmed, error: uErr } = await supabase
      .from("inbox_items")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("id", input.inboxItemId)
      .eq("status", "draft")
      .select("id");
    if (uErr) throw new Error(`inbox confirm failed: ${uErr.message}`);
    if (!confirmed || confirmed.length === 0) throw new Error("inbox_item_not_draft");
  } catch (e) {
    // Best-effort compensation: no half-written orders on the board, and no
    // orphan customer if this confirm was the one that created it.
    if (orderId) await supabase.from("orders").delete().eq("id", orderId);
    if (customer?.created) {
      try {
        const { data: stillUsed } = await supabase
          .from("orders")
          .select("id")
          .eq("customer_id", customer.customerId)
          .limit(1)
          .maybeSingle();
        if (!stillUsed) {
          await supabase.from("customers").delete().eq("id", customer.customerId);
        }
      } catch {
        // Cleanup is best-effort; never mask the original failure.
      }
    }
    throw e;
  }

  await incrementUsage(businessId, { ordersCreated: 1 });
  return { orderId: orderId as string, customerId };
}

export async function transitionOrder(
  businessId: string,
  actorId: string,
  orderId: string,
  to: OrderStatus,
): Promise<void> {
  const supabase = createServiceClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (error || !order) throw new Error("order_not_found");

  const from = order.status as OrderStatus;
  if (!STATUS_FLOW[from]?.includes(to)) throw new Error(`invalid_transition:${from}->${to}`);

  // Conditional on the status we read: a concurrent transition wins and
  // this update matches 0 rows instead of silently overwriting it.
  const { data: updated, error: uErr } = await supabase
    .from("orders")
    .update({ status: to })
    .eq("id", orderId)
    .eq("business_id", businessId)
    .eq("status", from)
    .select("id");
  if (uErr) throw new Error(`transition failed: ${uErr.message}`);
  if (!updated || updated.length === 0) throw new Error(`invalid_transition:${from}->${to}`);

  const { error: eErr } = await supabase.from("order_events").insert({
    order_id: orderId,
    from_status: from,
    to_status: to,
    actor_id: actorId,
  });
  if (eErr) {
    // Compensate: never leave a status change without its audit event.
    await supabase
      .from("orders")
      .update({ status: from })
      .eq("id", orderId)
      .eq("business_id", businessId)
      .eq("status", to);
    throw new Error(`order_event create failed: ${eErr.message}`);
  }
}
