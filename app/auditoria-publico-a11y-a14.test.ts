import { describe, expect, it } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { MATERIAIS_VITRINE } from "@/components/materiais-vitrine";
import { MATERIAIS_VITRINE_SLUGS } from "@/lib/materiais-vitrine-slugs";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("auditoria público/A11Y/A14 (24/12/2026)", () => {
  it("B4: home nasce visível sem JS e tem fallback do observer", () => {
    const css = read("app/globals.css");
    expect(css).toContain("html.js .home-reveal { opacity: 1;");
    expect(css).not.toMatch(/^\.home-reveal \{ opacity: 0;/m);
    expect(read("components/homepage-experience.tsx")).toContain("revealAll");
    expect(read("app/layout.tsx")).toContain('root.classList.add("js")');
  });

  it("B5: aviso de cookies honesto no site inteiro, sem botão Aceitar", () => {
    const notice = read("components/cookie-notice.tsx");
    expect(notice).not.toContain(">Aceitar</button>");
    expect(notice).toContain("fechar este aviso só esconde o aviso");
    expect(notice).toContain("SameSite=Lax; Secure");
    expect(read("app/layout.tsx")).toContain("<CookieNotice />");
    expect(read("components/homepage-experience.tsx")).not.toContain("site-cookie-consent");
  });

  it("B6: /cursos sem force-dynamic e catálogo cedo (26/12/2026)", () => {
    const cursos = read("app/cursos/page.tsx");
    expect(cursos).not.toContain("force-dynamic");
    expect(cursos.indexOf('id="formatos"')).toBeLessThan(cursos.indexOf("Objetivo e método"));
    expect(cursos.indexOf("Objetivo e método")).toBeLessThan(cursos.indexOf('id="trilhas"'));
  });

  it("B7/B8: logo sem quality 100 e ilhas logadas em dynamic()", () => {
    for (const file of ["components/navbar.tsx", "components/footer.tsx", "app/login/page.tsx"]) {
      expect(read(file)).not.toContain("quality={100}");
    }
    const navbar = read("components/navbar.tsx");
    expect(navbar).toContain('dynamic(() => import("@/components/notification-bell")');
    expect(navbar).toContain('dynamic(() => import("@/components/streak-badge")');
    expect(read("components/site-frame.tsx")).not.toContain('from "@/components/footer"');
  });

  it("B9/B10: todo material da vitrine tem slug; gratuito mostra tamanho real", () => {
    expect(MATERIAIS_VITRINE).toHaveLength(10);
    expect(new Set(MATERIAIS_VITRINE.map((m) => m.slug)).size).toBe(10);
    for (const material of MATERIAIS_VITRINE.filter((m) => m.href)) {
      expect(material.tamanhoArquivo).toBeTruthy();
      const bytes = statSync(join(process.cwd(), "public", material.href!)).size;
      const shown = material.tamanhoArquivo!.includes("MB")
        ? Math.round((bytes / 1_000_000) * 10) / 10
        : Math.round(bytes / 1000);
      expect(material.tamanhoArquivo).toContain(String(shown).replace(".", ","));
    }
    const sitemap = read("app/sitemap.ts");
    expect(sitemap).toContain("/materiais/vitrine/${slug}");
    expect([...MATERIAIS_VITRINE_SLUGS]).toEqual(MATERIAIS_VITRINE.map((m) => m.slug));
    expect(sitemap).toContain("Sitemap: falha ao carregar");
  });

  it("B11/B14/B15: scroll com rAF, score fora do analytics, sem Alt+C", () => {
    expect(read("components/blog-article-comments.tsx")).toContain("requestAnimationFrame(update)");
    expect(read("components/level-test-quiz.tsx")).not.toContain('track("level_test_completed", { score })');
    expect(read("components/navbar.tsx")).not.toContain('e.key.toLowerCase() === "c"');
    expect(read("app/layout.tsx")).toContain("Sem preferência salva vale o sistema");
  });

  it("B12/B13: login com autocomplete e links inline com alvo de 44px", () => {
    const login = read("app/login/page.tsx");
    expect(login).toContain('autoComplete="email"');
    expect(login).toContain('autoComplete="current-password"');
    expect(login).not.toContain("Google Cloud Console");
    expect(read("app/globals.css")).toContain(".inline-touch-link");
    expect(read("app/planos/page.tsx")).toContain("inline-touch-link");
  });

  it("B16/B17/B18: menu com role/setas, capa versionada, capa própria no catálogo", () => {
    const navbar = read("components/navbar.tsx");
    expect(navbar).toContain('id="mobile-navigation" role="navigation"');
    expect(navbar).toContain("handleMenuKeyDown");
    expect(read("lib/material-covers.ts")).toContain(".jpg?v=1");
    expect(read("app/api/capas/[slug]/route.ts")).toContain("stale-while-revalidate");
    expect(read("components/course-catalog.tsx")).toContain("<CourseCover");
    expect(read("components/course-cover.tsx")).toContain("Capa própria do curso");
  });

  it("F9/F10/F12/F13: sidebar alinhada, fonte admin, total auditoria, asChild", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain('{ href: "/planos", label: "Planos"');
    expect(shell).toContain('{ href: "/teste-de-nivel", label: "Teste de nível"');
    expect(shell).toContain('label: "Medalhas do sistema"');
    for (const file of ["app/admin/cupons/page.tsx", "app/admin/auditoria/page.tsx"]) {
      expect(read(file)).not.toMatch(/\btext-(xs|sm)\b|text-\[10px\]/);
    }
    expect(read("app/api/admin/access-logs/route.ts")).toContain("total");
    for (const file of ["app/pagamento/sucesso/page.tsx", "app/pagamento/recibo/[id]/page.tsx"]) {
      expect(read(file)).toContain("Button asChild");
      expect(read(file)).not.toMatch(/<Link[^>]*>\s*<Button/);
    }
  });
});
