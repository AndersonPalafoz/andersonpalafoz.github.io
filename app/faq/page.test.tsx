import { describe, it, expect } from "vitest";
import FaqPage, { metadata } from "./page";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("FaqPage Component Contract", () => {
  it("deve exportar metadata válida e o componente FaqPage", () => {
    expect(FaqPage).toBeDefined();
    expect(typeof FaqPage).toBe("function");
    expect(metadata.title).toContain("aulas de inglês");
    expect(metadata.alternates?.canonical).toBe("/faq");
  });

  it("usa botões da marca e schema sem avaliação inventada", () => {
    const source = readFileSync(join(process.cwd(), "app/faq/page.tsx"), "utf8");
    expect(source).toContain("btn-primary");
    expect(source).toContain("btn-secondary");
    expect(source).toContain("faqPageSchema");
    expect(source).not.toContain("aggregateRating");
    expect(source).not.toMatch(/text-(xs|sm)\b/);
  });
});
