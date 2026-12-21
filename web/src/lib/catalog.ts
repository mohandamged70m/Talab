import { toWesternDigits } from "./phone";

/**
 * Pure catalog matching: given an extracted item name ("تيشرت قطن أبيض مقاس M")
 * find the best catalog product ("تيشرت قطن") so the review form can prefill
 * its price. No AI, no database: deterministic, normalizing Arabic spelling
 * variants first (the same name is often written 5 different ways in chats).
 */

export interface CatalogProductLike {
  id: string;
  name: string;
  aliases: string[];
  price: number;
}

export interface CatalogMatch<P extends CatalogProductLike = CatalogProductLike> {
  product: P;
  score: number;
  matchedOn: string;
}

/** Below this score a match is too weak to prefill a price. */
export const CATALOG_MATCH_THRESHOLD = 0.75;

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;

/** Lowercase, western digits, no diacritics/tatweel, unified alef/ya/ta
 *  marbuta, punctuation removed, whitespace collapsed. */
export function normalizeProductName(raw: string | null | undefined): string {
  return (toWesternDigits(raw ?? "") ?? "")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSet(normalized: string): Set<string> {
  return new Set(normalized.split(" ").filter(Boolean));
}

/** 0..1 similarity between two already-normalized names. */
export function catalogNameScore(itemNorm: string, candidateNorm: string): number {
  if (!itemNorm || !candidateNorm) return 0;
  if (itemNorm === candidateNorm) return 1;

  const itemTokens = tokenSet(itemNorm);
  const candidateTokens = tokenSet(candidateNorm);
  if (candidateTokens.size === 0) return 0;

  let shared = 0;
  for (const token of candidateTokens) if (itemTokens.has(token)) shared++;
  if (shared === 0) return 0;

  const maxSize = Math.max(itemTokens.size, candidateTokens.size);
  const ratio = shared / maxSize;
  // Full containment ("تيشرت قطن M" contains "تيشرت قطن") is a strong signal;
  // partial overlap needs a much higher ratio to count.
  const contained =
    shared === candidateTokens.size || shared === itemTokens.size;
  return contained ? 0.8 + 0.15 * ratio : ratio * 0.8;
}

/** Best catalog match for one item name, or null below the threshold. */
export function matchCatalogProduct<P extends CatalogProductLike>(
  itemName: string | null | undefined,
  products: P[],
): CatalogMatch<P> | null {
  const itemNorm = normalizeProductName(itemName);
  if (!itemNorm || products.length === 0) return null;

  let best: CatalogMatch<P> | null = null;
  for (const product of products) {
    for (const candidate of [product.name, ...(product.aliases ?? [])]) {
      const score = catalogNameScore(itemNorm, normalizeProductName(candidate));
      if (score > (best?.score ?? 0)) {
        best = { product, score, matchedOn: candidate };
      }
    }
  }
  return best && best.score >= CATALOG_MATCH_THRESHOLD ? best : null;
}
