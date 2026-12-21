import { describe, expect, it } from "vitest";
import {
  CATALOG_MATCH_THRESHOLD,
  catalogNameScore,
  matchCatalogProduct,
  normalizeProductName,
  type CatalogProductLike,
} from "@/lib/catalog";

const tshirt: CatalogProductLike = {
  id: "p1",
  name: "تيشرت قطن",
  aliases: ["t-shirt", "تي شيرت"],
  price: 250,
};
const abaya: CatalogProductLike = {
  id: "p2",
  name: "عباية سادة",
  aliases: ["عبايه"],
  price: 600,
};

describe("normalizeProductName", () => {
  it("unifies alef/ya/ta marbuta variants", () => {
    expect(normalizeProductName("أحمد")).toBe(normalizeProductName("احمد"));
    expect(normalizeProductName("عباية")).toBe(normalizeProductName("عبايه"));
    expect(normalizeProductName("مصطفى")).toBe(normalizeProductName("مصطفي"));
  });

  it("strips diacritics and tatweel", () => {
    expect(normalizeProductName("تَيْشيرت")).toBe("تيشيرت");
    expect(normalizeProductName("تيـــشرت")).toBe("تيشرت");
  });

  it("converts Arabic-Indic digits", () => {
    expect(normalizeProductName("مقاس ٤٢")).toBe("مقاس 42");
  });

  it("removes punctuation and collapses whitespace", () => {
    expect(normalizeProductName("  تيشرت - قطن!!  M ")).toBe("تيشرت قطن m");
  });
});

describe("catalogNameScore", () => {
  it("is 1 for identical normalized names", () => {
    expect(catalogNameScore("تيشرت قطن", "تيشرت قطن")).toBe(1);
  });

  it("scores containment highly", () => {
    expect(catalogNameScore("تيشرت قطن ابيض مقاس m", "تيشرت قطن")).toBeGreaterThanOrEqual(
      CATALOG_MATCH_THRESHOLD,
    );
  });

  it("scores unrelated names at 0", () => {
    expect(catalogNameScore("حذاء رياضي", "تيشرت قطن")).toBe(0);
  });
});

describe("matchCatalogProduct", () => {
  it("matches by product name with extra words", () => {
    const match = matchCatalogProduct("تيشرت قطن أبيض مقاس M", [tshirt, abaya]);
    expect(match?.product.id).toBe("p1");
    expect(match?.matchedOn).toBe("تيشرت قطن");
  });

  it("matches by alias", () => {
    const match = matchCatalogProduct("T-Shirt black", [tshirt, abaya]);
    expect(match?.product.id).toBe("p1");
    expect(match?.matchedOn).toBe("t-shirt");
  });

  it("picks the best of several candidates", () => {
    const match = matchCatalogProduct("عبايه سوداء", [tshirt, abaya]);
    expect(match?.product.id).toBe("p2");
  });

  it("returns null for unrelated or empty input", () => {
    expect(matchCatalogProduct("كوب شاي", [tshirt, abaya])).toBeNull();
    expect(matchCatalogProduct("", [tshirt, abaya])).toBeNull();
    expect(matchCatalogProduct("تيشرت", [])).toBeNull();
  });

  it("keeps the product payload on the match", () => {
    const match = matchCatalogProduct("تيشرت قطن", [tshirt]);
    expect(match?.product.price).toBe(250);
  });
});
