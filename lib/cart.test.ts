import { describe, expect, it } from "vitest";
import {
  cartSubtotalCents,
  decodeCartMetadata,
  encodeCartMetadata,
  phasedDiscountPreview,
  sanitizeCartItems,
} from "./cart";

describe("cart", () => {
  it("dedupes and totals", () => {
    const items = sanitizeCartItems([
      { kind: "course", id: 1, title: "A", priceCents: 45000 },
      { kind: "course", id: 1, title: "A", priceCents: 45000 },
      { kind: "material", id: 2, title: "B", priceCents: 1990 },
    ]);
    expect(items).toHaveLength(2);
    expect(cartSubtotalCents(items)).toBe(46990);
  });

  it("metadata roundtrip com snapshot de preço por item", () => {
    expect(
      decodeCartMetadata(
        encodeCartMetadata([
          { kind: "course", id: 3, offerId: 9, priceCents: 45000 },
          { kind: "material", id: 4, priceCents: 1990 },
        ]),
      ),
    ).toEqual([
      { kind: "course", id: 3, offerId: 9, priceCents: 45000 },
      { kind: "material", id: 4, offerId: null, priceCents: 1990 },
    ]);
  });

  it("lê metadados antigos sem snapshot e colapsa mesmo curso com ofertas diferentes", () => {
    expect(decodeCartMetadata("c:3:9,m:4:0")).toEqual([
      { kind: "course", id: 3, offerId: 9, priceCents: null },
      { kind: "material", id: 4, offerId: null, priceCents: null },
    ]);
    expect(decodeCartMetadata("c:3:9:45000,c:3:10:45000")).toHaveLength(1);
  });

  it("phased coupon example", () => {
    expect(phasedDiscountPreview(45000, 40, 20)).toEqual({ firstCents: 27000, recurringCents: 36000 });
  });
});
