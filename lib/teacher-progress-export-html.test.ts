import { describe, expect, it } from "vitest";
import { escapeHtml } from "./html-escape";
import { buildProgressExportHtml } from "./teacher-progress-export-html";

describe("escapeHtml", () => {
  it("neutraliza tags, aspas e &", () => {
    expect(escapeHtml(`<img src=x onerror="alert(1)">`)).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
    expect(escapeHtml("A & B 'C'")).toBe("A &amp; B &#39;C&#39;");
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(3)).toBe("3");
  });
});

describe("exportação de progresso (PDF) — XSS armazenado", () => {
  it("nome/e-mail/status maliciosos saem escapados, sem tag executável", () => {
    const html = buildProgressExportHtml(
      [
        {
          name: `<img src=x onerror=alert(document.cookie)>`,
          email: `"><script>alert(1)</script>@exemplo.test`,
          approvalStatus: `<svg onload=alert(2)>`,
          enrollmentsCount: 2,
        },
      ],
      new Date("2026-12-26T12:00:00Z"),
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<svg");
    expect(html).toContain("&lt;img src=x onerror=alert(document.cookie)&gt;");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    // O único script da página continua sendo o de impressão.
    expect(html.match(/<script>/g)).toHaveLength(1);
    expect(html).toContain("<script>window.print()</script>");
  });

  it("aluno normal e lista vazia seguem legíveis", () => {
    const html = buildProgressExportHtml([
      { name: "Aluna Exemplo", email: "aluna@exemplo.test", approvalStatus: "approved", enrollmentsCount: 1 },
    ]);
    expect(html).toContain("<td>Aluna Exemplo</td>");
    expect(buildProgressExportHtml([])).toContain("Nenhum aluno encontrado.");
  });
});
