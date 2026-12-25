import { describe, expect, it } from "vitest";
import { parseNumericRouteId } from "./route-id";

describe("parseNumericRouteId", () => {
  it("aceita ID numérico positivo", () => {
    expect(parseNumericRouteId("5")).toBe(5);
    expect(parseNumericRouteId(" 42 ")).toBe(42);
  });
  it("rejeita slug sem virar NaN", () => {
    expect(parseNumericRouteId("ingles-a1")).toBeNull();
    expect(parseNumericRouteId("gramatica-a1")).toBeNull();
  });
  it("rejeita vazio, zero, negativo, decimal e texto misto", () => {
    for (const v of ["", "0", "-3", "1.5", "12a", "a12", null, undefined]) {
      expect(parseNumericRouteId(v)).toBeNull();
    }
  });
});
