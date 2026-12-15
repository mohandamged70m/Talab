import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * LIVE end-to-end check against the real Supabase + Gemini in .env.local.
 * Skipped unless TALAB_LIVE=1 (creates one Business, deletes it after):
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

describe.skipIf(!live)("live: capture -> draft -> confirmed order", () => {
  it("runs the whole owner path against real services and cleans up", async () => {
// (timeout set below: real network + Gemini calls exceed the 5s default)

    loadEnvLocal();
    const { createServiceClient } = await import("../supabase");
    const { extractDraft } = await import("../extractor/gemini");
    const { confirmDraft, transitionOrder } = await import("../orders");
    const { getDailySummary } = await getImportSummary();

    const supabase = createServiceClient();
    const { data: business, error: bErr } = await supabase
      .from("businesses")
      .insert({ owner_id: "live-test", name: "LIVE TEST — delete me" })
      .select("id")
      .single();
    if (bErr || !business) throw new Error(`business insert: ${bErr?.message}`);
    const businessId = business.id as string;

    try {
      const { error: mErr } = await supabase
        .from("members")
        .insert({ business_id: businessId, user_id: "live-test", role: "owner" });
      if (mErr) throw new Error(`member insert: ${mErr.message}`);

      // 1) Real Gemini extraction of an Egyptian Arabic message.
      const msg = "أنا سارة 01012345678 عايزة 2 عباية مقاس L، العنوان مدينة نصر شارع الطيران، الدفع كاش عند الاستلام";
      const { result, source } = await extractDraft({ kind: "text", text: msg });
      expect(source).toBe("gemini");
      expect(result.phoneE164).toBe("+201012345678");
      expect(result.draft.items[0]).toMatchObject({ name: "عباية", quantity: 2 });
      expect(result.draft.items[0].variant).toContain("L");

      // 2) Inbox item -> confirm -> order + customer + event.
      const { data: item, error: iErr } = await supabase
        .from("inbox_items")
        .insert({ business_id: businessId, source: "text", raw_text: msg, status: "draft" })
        .select("id")
        .single();
      if (iErr || !item) throw new Error(`inbox insert: ${iErr?.message}`);

      const { orderId, customerId } = await confirmDraft(businessId, "live-test", {
        inboxItemId: item.id as string,
        customer_name: result.draft.customer_name,
        phone: result.draft.phone,
        address: result.draft.address,
        items: result.draft.items,
        delivery_notes: result.draft.delivery_notes,
        payment_hint: result.draft.payment_hint,
        total: null,
      });
      expect(orderId).toBeTruthy();
      expect(customerId).toBeTruthy();

      // 3) Double-confirm is rejected (no duplicate orders).
      await expect(
        confirmDraft(businessId, "live-test", {
          inboxItemId: item.id as string,
          customer_name: null, phone: null, address: null, items: [],
          delivery_notes: null, payment_hint: null, total: null,
        }),
      ).rejects.toThrow("inbox_item_not_draft");

      // 4) Board transitions + Daily Summary see the order.
      await transitionOrder(businessId, "live-test", orderId, "preparing");
      const summary = await getDailySummary(businessId);
      expect(summary.ordersToday).toBe(1);
      expect(summary.topItems[0]).toMatchObject({ name: "عباية", quantity: 2 });
    } finally {
      await supabase.from("businesses").delete().eq("id", businessId);
    }
  }, 120_000);
});

async function getImportSummary() {
  return import("../summary");
}
