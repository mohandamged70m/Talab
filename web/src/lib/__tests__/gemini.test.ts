import { afterEach, describe, expect, it, vi } from "vitest";
import { extractDraft } from "../extractor/gemini";

function geminiSuccess(raw: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(raw) }] } }],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

const rawDraft = {
  customer_name: "نور",
  phone: "01012345678",
  address: "مدينة نصر",
  items: [{ name: "عباية", quantity: 1, variant: null }],
  delivery_notes: null,
  payment_hint: "كاش عند الاستلام",
  confidence: {},
  missing_fields: ["delivery_notes"],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("extractDraft reliability", () => {
  it("retries once on a transient 503 then returns the Gemini draft", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(geminiSuccess(rawDraft));
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "أنا نور 01012345678 عايزة عباية" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out.source).toBe("gemini");
    expect(out.result.phoneE164).toBe("+201012345678");
    expect(out.result.draft.items[0]).toMatchObject({ name: "عباية", quantity: 1 });
  });

  it("retries once when the model returns invalid JSON", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const bad = new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }),
      { status: 200 },
    );
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(bad)
      .mockResolvedValueOnce(geminiSuccess(rawDraft));
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "order" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out.source).toBe("gemini");
  });

  it("retries once after a network failure", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(geminiSuccess(rawDraft));
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "order" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out.source).toBe("gemini");
  });

  it("does not retry non-transient 400 errors and falls back to manual", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ error: { message: "bad schema" } }), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "order" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(out.source).toBe("manual");
    expect(out.aiError).toContain("400");
  });

  it("does not retry a daily quota 429", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              status: "RESOURCE_EXHAUSTED",
              message: "Quota exceeded for quota metric GenerateRequestsPerDay",
            },
          }),
          { status: 429 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "order" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(out.source).toBe("manual");
    expect(out.aiError).toMatch(/daily quota/i);
  });

  it("honours a Retry-After header on transient 429", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "rate limited" } }), {
          status: 429,
          headers: { "retry-after": "0" },
        }),
      )
      .mockResolvedValueOnce(geminiSuccess(rawDraft));
    vi.stubGlobal("fetch", fetchMock);

    const out = await extractDraft({ kind: "text", text: "order" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(out.source).toBe("gemini");
  });
});
