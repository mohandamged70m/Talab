import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/**
 * LIVE end-to-end check against the real Supabase + Gemini in .env.local.
 * Skipped unless TALAB_LIVE=1 (creates one Seller, deletes it after):
 *   TALAB_LIVE=1 npm test -- live
 */
const live = process.env.TALAB_LIVE === "1";

function loadEnvLocal() {
  try {
    for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = l.match(/^([^#=]+)=(.*)$/);
      if (m && !process.env[m[1].trim()]) process.env[m[1].trim()] = m[2].trim();
    }
  } catch { /* default run: env may already be injected by the platform */ }
}

describe.skipIf(!live)("live: capture -> pending capture -> confirmed order", () => {
  it("runs the whole owner path against real services and cleans up", async () => {
    // (timeout set below: real network + Gemini calls exceed the 5s default)
    loadEnvLocal();
    const { createServiceClient } = await import("../supabase");
    const { extractDraft } = await import("../extractor/gemini");
    const { confirmCapture, transitionOrder, deleteOrder } = await import("../data/mutations");
    const { getDailySummary } = await import("../data/queries");

    const supabase = createServiceClient();
    const { data: seller, error: sErr } = await supabase
      .from("sellers")
      .insert({
        clerk_user_id: "live-test",
        name: "LIVE TEST — delete me",
        language: "ar",
        currency: "EGP",
        message_templates: {},
      })
      .select("id")
      .single();
    if (sErr || !seller) throw new Error(`seller insert: ${sErr?.message}`);
    const sellerId = seller.id as string;

    try {
      // 1) Real Gemini extraction of an Egyptian Arabic message.
      const msg = "أنا سارة 01012345678 عايزة 2 عباية مقاس L، العنوان مدينة نصر شارع الطيران، الدفع كاش عند الاستلام";
      const { result, source } = await extractDraft({ kind: "text", text: msg });
      expect(source).toBe("gemini");
      expect(result.phoneE164).toBe("+201012345678");
      expect(result.draft.items[0]).toMatchObject({ name: "عباية", quantity: 2 });
      expect(result.draft.items[0].variant).toContain("L");

      // 2) Pending capture -> confirm -> order + customer + history.
      const { data: capture, error: cErr } = await supabase
        .from("captures")
        .insert({ seller_id: sellerId, source: "text", raw_text: msg, status: "pending" })
        .select("id")
        .single();
      if (cErr || !capture) throw new Error(`capture insert: ${cErr?.message}`);

      const { orderId, customerId } = await confirmCapture(sellerId, "live-test", {
        captureId: capture.id as string,
        customer_name: result.draft.customer_name,
        phone: result.draft.phone,
        address: result.draft.address,
        items: result.draft.items.map((i) => ({
          name: i.name,
          quantity: i.quantity ?? 1,
          variant: i.variant,
          unit_price: 250,
        })),
        delivery_fee: 0,
        delivery_notes: result.draft.delivery_notes,
        payment_hint: result.draft.payment_hint,
      });
      expect(orderId).toBeTruthy();
      expect(customerId).toBeTruthy();

      // 3) Double-confirm is rejected (no duplicate orders).
      await expect(
        confirmCapture(sellerId, "live-test", {
          captureId: capture.id as string,
          customer_name: null,
          phone: null,
          address: null,
          items: [],
          delivery_fee: 0,
          delivery_notes: null,
          payment_hint: null,
        }),
      ).rejects.toThrow("capture_not_pending");

      // 4) Board transitions + Daily Summary see the order.
      await transitionOrder(sellerId, "live-test", orderId, "preparing");
      const summary = await getDailySummary(sellerId);
      expect(summary.ordersToday).toBe(1);
      expect(summary.topItems[0]).toMatchObject({ name: "عباية", quantity: 2 });

      // 5) Order delete cascades items/history.
      expect(await deleteOrder(sellerId, orderId)).toBe(true);
    } finally {
      await supabase.from("sellers").delete().eq("id", sellerId);
    }
  }, 120_000);
});
