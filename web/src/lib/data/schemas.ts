import { z } from "zod";

/** Domain input schemas for the v2 data layer (shared by server actions,
 *  route handlers and tests). Keep this file free of Supabase/server imports. */

export const OrderStatusSchema = z.enum(["new", "preparing", "shipped", "delivered", "cancelled"]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

/** Allowed order status transitions. Delivered/Cancelled are terminal. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const CaptureStatusSchema = z.enum(["pending", "confirmed", "discarded"]);
export type CaptureStatus = z.infer<typeof CaptureStatusSchema>;

export const PaymentStatusSchema = z.enum(["unpaid", "paid"]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

/** Normalized payment methods stored on orders.payment_method. */
export const PaymentMethodCodeSchema = z.enum(["cod", "cash", "transfer", "wallet", "other"]);
export type PaymentMethodCode = z.infer<typeof PaymentMethodCodeSchema>;

/** Map free-text payment hints (Arabic/English chat wording) to a code. */
export function normalizePaymentMethodCode(hint: string | null | undefined): PaymentMethodCode {
  const t = (hint ?? "").trim().toLowerCase();
  if (!t) return "cod";
  if (/cod|cash on delivery|عند الاستلام|الدفع عند|كاش عند|عند التسليم/.test(t)) return "cod";
  if (/transfer|bank|تحويل|بنك/.test(t)) return "transfer";
  if (/wallet|vodafone|orange|فودافون|محفظة|انستاباي|instapay/.test(t)) return "wallet";
  if (/cash|كاش|نقد/.test(t)) return "cash";
  return "other";
}

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const CaptureSourceSchema = z.enum(["text", "share_target", "image", "audio", "whatsapp"]);
export type CaptureSource = z.infer<typeof CaptureSourceSchema>;

export const SellerSetupInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  language: z.enum(["ar", "en"]).default("ar"),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/)
    .default("EGP"),
  message_templates: z.record(z.string(), z.unknown()).default({}),
});
export type CreateSellerInput = z.input<typeof SellerSetupInputSchema>;

export const ConfirmCaptureItemSchema = z.object({
  name: z.string().trim().min(1),
  quantity: z.number().int().positive().default(1),
  variant: z.string().trim().nullable().default(null),
  // null = price unknown (bulk confirm from a draft). The server fills it
  // from the catalog and refuses the confirm if it cannot: a zero price
  // would silently corrupt revenue and COD totals. An explicit 0 stays 0.
  unit_price: z.number().nonnegative().nullable().default(null),
});
export type ConfirmCaptureItem = z.input<typeof ConfirmCaptureItemSchema>;

/**
 * Owner-confirmed capture -> order. No `total` field: the order total is
 * computed by the `order_totals` view from item quantities/prices + delivery
 * fee. `delivery_fee` and line `unit_price` are the only money inputs.
 */
export const ConfirmCaptureInputSchema = z.object({
  captureId: z.string().uuid(),
  customer_name: z.string().nullable().default(null),
  phone: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
  items: z.array(ConfirmCaptureItemSchema).default([]),
  delivery_fee: z.number().nonnegative().default(0),
  delivery_notes: z.string().nullable().default(null),
  payment_hint: z.string().nullable().default(null),
  payment_method_code: PaymentMethodCodeSchema.nullable().optional(),
  delivery_date: IsoDateSchema.nullable().optional(),
});
export type ConfirmCaptureInput = z.input<typeof ConfirmCaptureInputSchema>;

export const UpdateOrderInputSchema = z
  .object({
    delivery_fee: z.number().nonnegative().optional(),
    notes: z.string().nullable().optional(),
    payment_method: z.string().nullable().optional(),
    payment_status: PaymentStatusSchema.optional(),
    paid_at: z.string().nullable().optional(),
    delivery_date: IsoDateSchema.nullable().optional(),
  })
  .strict();
export type UpdateOrderInput = z.input<typeof UpdateOrderInputSchema>;

export const UpdateOrderItemInputSchema = z.object({
  name: z.string().trim().min(1).optional(),
  quantity: z.number().int().positive().optional(),
  variant: z.string().trim().nullable().optional(),
  unit_price: z.number().nonnegative().optional(),
});
export type UpdateOrderItemInput = z.input<typeof UpdateOrderItemInputSchema>;

export const UpdateCustomerInputSchema = z
  .object({
    name: z.string().nullable().optional(),
    default_address: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  })
  .strict();
export type UpdateCustomerInput = z.input<typeof UpdateCustomerInputSchema>;

export const CaptureIdSchema = z.string().uuid();
export const OrderIdSchema = z.string().uuid();
export const CustomerIdSchema = z.string().uuid();
export const ProductIdSchema = z.string().uuid();

/** Catalog product: one name, optional aliases, one unit price. */
export const ProductInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  aliases: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  price: z.number().nonnegative().default(0),
  active: z.boolean().default(true),
});
export type ProductInput = z.input<typeof ProductInputSchema>;

/** PATCH input: every field optional, unknown keys rejected. */
export const ProductUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    aliases: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    price: z.number().nonnegative().optional(),
    active: z.boolean().optional(),
  })
  .strict();
export type ProductUpdateInput = z.input<typeof ProductUpdateSchema>;

/** Seller message templates (keys validated against TEMPLATE_KEYS in the DAL). */
export const UpdateSellerTemplatesInputSchema = z
  .object({
    templates: z.record(z.string().max(40), z.string().max(2000)),
  })
  .strict();
export type UpdateSellerTemplatesInput = z.input<typeof UpdateSellerTemplatesInputSchema>;
