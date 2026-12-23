import { describe, expect, it } from "vitest";
import { escapeCsvCell } from "./csv";

describe("escapeCsvCell", () => {
  it("mantém número como número, inclusive negativo e decimal", () => {
    expect(escapeCsvCell(0)).toBe("0");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell(-5)).toBe("-5");
    expect(escapeCsvCell(12.5)).toBe("12.5");
  });

  it("número não finito vira célula vazia", () => {
    expect(escapeCsvCell(Number.NaN)).toBe('""');
    expect(escapeCsvCell(Number.POSITIVE_INFINITY)).toBe('""');
  });

  it("coloca texto entre aspas e duplica aspas internas", () => {
    expect(escapeCsvCell("Ana")).toBe('"Ana"');
    expect(escapeCsvCell('Ana "Bia"')).toBe('"Ana ""Bia"""');
    expect(escapeCsvCell("a;b,c")).toBe('"a;b,c"');
    expect(escapeCsvCell("linha1\nlinha2")).toBe('"linha1\nlinha2"');
    expect(escapeCsvCell("")).toBe('""');
    expect(escapeCsvCell(null)).toBe('""');
    expect(escapeCsvCell(undefined)).toBe('""');
  });

  it("prefixa apóstrofo em texto que a planilha leria como fórmula", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell("+5511999999999")).toBe('"\'+5511999999999"');
    expect(escapeCsvCell("-5")).toBe('"\'-5"');
    expect(escapeCsvCell("@usuario")).toBe('"\'@usuario"');
    expect(escapeCsvCell("\t=SUM(A1)")).toBe('"\'\t=SUM(A1)"');
    expect(escapeCsvCell("\r=SUM(A1)")).toBe('"\'\r=SUM(A1)"');
  });

  it("detecta fórmula mesmo depois de espaços iniciais", () => {
    expect(escapeCsvCell("  =SUM(A1)")).toBe('"\'  =SUM(A1)"');
    expect(escapeCsvCell("   +cmd")).toBe('"\'   +cmd"');
    expect(escapeCsvCell(" -2+3")).toBe('"\' -2+3"');
    expect(escapeCsvCell(" @handle")).toBe('"\' @handle"');
    expect(escapeCsvCell(" \t=SUM(A1)")).toBe('"\' \t=SUM(A1)"');
    expect(escapeCsvCell("  \r=SUM(A1)")).toBe('"\'  \r=SUM(A1)"');
  });

  it("não prefixa texto comum nem fórmula fora do início", () => {
    expect(escapeCsvCell("Turma = A")).toBe('"Turma = A"');
    expect(escapeCsvCell("  Ana Maria")).toBe('"  Ana Maria"');
    expect(escapeCsvCell("a=b")).toBe('"a=b"');
  });
});
