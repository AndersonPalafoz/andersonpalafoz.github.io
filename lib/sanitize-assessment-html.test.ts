import { describe, expect, it } from "vitest";
import { sanitizeAssessmentHtml } from "./sanitize-assessment-html";

describe("sanitizeAssessmentHtml (servidor, sem jsdom)", () => {
  it("mantém formatação do editor e imagem do upload", () => {
    const html =
      '<p>Leia <strong>com atenção</strong> e <em>responda</em>.</p>' +
      '<img src="https://example.com/questao.png" style="width: 50%; max-width: 100%; height: auto; border-radius: 12px; margin: 12px 0;" alt="Imagem da questão" />';
    const clean = sanitizeAssessmentHtml(html);
    expect(clean).toContain("<strong>com atenção</strong>");
    expect(clean).toContain("<em>responda</em>");
    expect(clean).toContain('src="https://example.com/questao.png"');
    expect(clean).toContain("width:50%");
  });

  it("remove script, iframe, handlers e URIs perigosas", () => {
    const clean = sanitizeAssessmentHtml(
      '<p onclick="alert(1)">Oi</p><script>alert(2)</script>' +
        '<iframe src="https://evil.example"></iframe>' +
        '<a href="javascript:alert(3)">clique</a>' +
        '<img src="x" onerror="alert(4)" />',
    );
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("iframe");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("Oi");
  });

  it("link externo em nova aba ganha rel seguro", () => {
    const clean = sanitizeAssessmentHtml(
      '<a href="https://example.com" target="_blank">material</a>',
    );
    expect(clean).toContain('rel="noopener noreferrer"');
  });
});
