/** Size-capped JSON body reader: never parses an unbounded body. */
export type CappedJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; tooLarge: boolean };

export async function readJsonCapped(req: Request, maxBytes: number): Promise<CappedJsonResult> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, tooLarge: true };
  }
  const text = await req.text().catch(() => null);
  if (text == null) return { ok: false, tooLarge: false };
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, tooLarge: true };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, tooLarge: false };
  }
}
