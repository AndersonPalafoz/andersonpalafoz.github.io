import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("padrão visual global (26/12/2026)", () => {
  it("cartão claro dentro de seção da marca não herda texto branco", () => {
    const css = read("app/globals.css");
    expect(css).toContain(".on-brand :where(.surface-card, .card, .metric-card, .empty-state)");
    expect(css).toContain("color: hsl(var(--card-foreground))");
    expect(css).toContain(".filter-panel");
    expect(css).toContain(".filter-chip[aria-pressed=\"true\"]");
    expect(css).toContain(".visual-cover");
    expect(css).toContain(".dark .bg-success-50");
    expect(css).toContain(".dark .bg-warn-50");
    expect(css).toContain(".dark select option");
  });

  it("desejos não usa texto branco sobre cartão claro", () => {
    const engagement = read("components/course-engagement.tsx");
    expect(engagement).not.toContain("border-white/40 bg-white/10 text-white");
    expect(engagement).toContain("border-border bg-card text-foreground");
  });

  it("FAQ e experimental têm páginas próprias, contato só linka", () => {
    const contato = read("app/contato/page.tsx");
    const faqBrowser = read("components/faq-browser.tsx");
    const experimental = read("app/aula-experimental/page.tsx");
    const navbar = read("components/navbar.tsx");
    const footer = read("components/footer.tsx");
    const sitemap = read("app/sitemap.ts");

    expect(contato).toContain('href="/faq"');
    expect(contato).toContain('href="/aula-experimental"');
    expect(contato).not.toContain("<TrialRequestForm");
    expect(faqBrowser).toContain("Buscar uma dúvida");
    expect(faqBrowser).toContain("justify-between");
    expect(faqBrowser).toContain("faq-summary-icon");
    expect(experimental).toContain("<TrialRequestForm />");
    expect(navbar).toContain('{ href: "/faq", label: "FAQ" }');
    expect(navbar).toContain('href="/aula-experimental"');
    expect(footer).toContain('"/aula-experimental"');
    expect(sitemap).toContain("/aula-experimental");
    expect(sitemap).toContain("/faq");
  });

  it("aviso de tema não cobre conteúdo e cookie é curto embaixo", () => {
    const navbar = read("components/navbar.tsx");
    const cookie = read("components/cookie-notice.tsx");
    expect(navbar).toContain('aria-live="polite" className="sr-only"');
    expect(cookie).toContain("fixed inset-x-3 bottom-");
    expect(cookie).not.toContain("Sua privacidade importa");
  });

  it("vazio não vira cartão: depoimentos curto e Drive só com link", () => {
    const depoimentos = read("app/depoimentos/page.tsx");
    const curso = read("app/cursos/[id]/page.tsx");
    expect(depoimentos).not.toContain("py-28");
    expect(depoimentos).toContain("Ainda não há depoimentos publicados");
    expect(curso).toContain("{driveLinks.length > 0 && (");
    expect(curso).not.toContain("Nenhum material do Google Drive está vinculado");
  });

  it("erro global respeita tema do aparelho sem depender de tokens", () => {
    const globalError = read("app/global-error.tsx");
    expect(globalError).toContain("prefers-color-scheme: dark");
    expect(globalError).not.toContain('className="bg-white');
  });
});
