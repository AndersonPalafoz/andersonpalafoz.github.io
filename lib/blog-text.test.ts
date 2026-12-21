import { describe, expect, it } from "vitest";
import { stripMarkdown, summarizeArticle } from "./blog-text";

describe("resumo do blog", () => {
  it("gera excerto curto e tempo de leitura sem devolver o texto inteiro", () => {
    const content = `# Título\n\n${"palavra ".repeat(500)}`;
    const summary = summarizeArticle(content);
    expect(summary.excerpt.length).toBeLessThanOrEqual(280);
    expect(summary.readingTime).toBe(3);
    expect(stripMarkdown("**oi** [link](/blog)")).toBe("oi link");
  });
});
