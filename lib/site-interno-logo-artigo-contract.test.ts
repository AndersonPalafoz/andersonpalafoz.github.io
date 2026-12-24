import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STATIC_ARTICLES } from "./blog-static-post";
import { CONTACT_WHATSAPP_URL } from "./contact";
import { PanelEmptyState, PanelErrorState } from "@/components/panel-state";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("segurança P1 das áreas internas", () => {
  it("comentários de material respeitam visibilidade e exclusão", () => {
    const source = read("app/api/materials/[id]/comments/route.ts");
    expect(source).toContain("material.deletedAt");
    expect(source).toContain("hasMaterialAccess");
    expect(source).toContain("loadVisibleMaterial");
    expect(source).toContain('eq(materialComments.materialId, materialId)');
  });

  it("comentários de artigo exigem artigo publicado e não enumeram rascunho", () => {
    const source = read("app/api/articles/[id]/comments/route.ts");
    expect(source).toContain("loadPublishedArticle");
    expect(source).toContain("isNull(articles.deletedAt)");
    expect(source).toContain("isNotNull(articles.published)");
    expect(source).toContain("lte(articles.published, new Date())");
  });

  it("reviews só acompanham curso existente e não excluído", () => {
    const source = read("app/api/course-reviews/[courseId]/route.ts");
    expect(source).toContain("courseIsVisible");
    expect(source).toContain("isNull(courses.deletedAt)");
    expect(source.match(/courseIsVisible\(courseId\)/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("acesso externo não reativa excluído nem aprova conta existente de carona", () => {
    const source = read("app/api/admin/external-students/access/route.ts");
    expect(source).toContain("account?.deletedAt");
    expect(source).toContain("skippedDeletedAccount");
    expect(source).toContain("skippedNotApproved");
    expect(source).toContain("externalClass.deletedAt");
    // Só a criação de conta nova nasce aprovada; updates não forçam aprovação.
    expect(source.match(/approvalStatus: "approved"/g)).toHaveLength(1);
  });

  it("Classroom relê aprovação, exclusão e senha pendente no banco", () => {
    const source = read("lib/classroom-route-auth.ts");
    expect(source).toContain("db.query.users.findFirst");
    expect(source).toContain("user.deletedAt");
    expect(source).toContain('user.approvalStatus !== "approved"');
    expect(source).toContain("user.mustChangePassword");
    expect(source).toContain("role: user.role");
  });

  it("páginas superadmin têm layout server-side como cupons/auditoria", () => {
    for (const page of ["atividades", "matriculas", "liberacao-acesso"]) {
      const layout = read(`app/admin/${page}/layout.tsx`);
      expect(layout).toContain("requireSuperAdmin");
      expect(layout).toContain('redirect("/admin?notice=restricted")');
    }
  });
});

describe("logo antiga fora das telas", () => {
  it("rewrites públicos apontam para a v5 transparente e favicon v4", () => {
    const config = read("next.config.ts");
    expect(config).toContain('destination: "/api/brand/logo-horizontal-v5.png"');
    expect(config).toContain('destination: "/api/brand/logo-principal-v5.png"');
    expect(config).toContain('destination: "/api/brand/favicon-v4.png"');
    expect(config).not.toContain("logo-horizontal-v2");
    expect(config).not.toContain("logo-principal-v2");
  });

  it("aliases v2-v4 servem v5 e contornos v1-v4 servem v6; v2 intencionais ficam", () => {
    const brandRoute = read("app/api/brand/[asset]/route.ts");
    for (const name of ["horizontal", "compacta", "principal"]) {
      for (const version of [2, 3, 4]) {
        expect(brandRoute).toContain(
          `"logo-${name}-v${version}.png": () => import("@/lib/brand-data/logo-${name}-v5")`,
        );
      }
    }
    for (const name of ["horizontal", "compacta"]) {
      for (const version of [1, 2, 3, 4]) {
        expect(brandRoute).toContain(
          `"logo-${name}-contorno-v${version}.png": () => import("@/lib/brand-data/logo-${name}-contorno-v6")`,
        );
      }
    }
    // Nenhum módulo superado continua referenciado pela rota.
    expect(brandRoute).not.toMatch(/brand-data\/logo-(horizontal|compacta|principal)-v3"/);
    expect(brandRoute).not.toMatch(/brand-data\/logo-(horizontal|compacta)-contorno-v[1-4]"/);
    expect(brandRoute).toContain('"favicon-v2.png": () => import("@/lib/brand-data/favicon-v3")');
    expect(brandRoute).toContain('"logo-monocromatica-v2.png": () => import("@/lib/brand-data/logo-monocromatica-v2")');
    expect(brandRoute).toContain('"logo-icone-p-branco-vermelho-v2.png": () => import("@/lib/brand-data/logo-icone-p-branco-vermelho-v2")');
  });

  it("logo sem selo-caixa: contorno branco seguindo o desenho só no escuro", () => {
    // Header, rodapé e login: solta no claro, variante com contorno no escuro.
    expect(read("components/navbar.tsx")).toContain("BRAND_ASSETS.compactOutline");
    expect(read("components/footer.tsx")).toContain("BRAND_ASSETS.horizontalOutline");
    expect(read("app/login/page.tsx")).toContain("BRAND_ASSETS.compactOutline");
    for (const path of ["components/navbar.tsx", "components/footer.tsx", "app/login/page.tsx", "app/dashboard/dashboard-shell.tsx", "app/globals.css"]) {
      expect(read(path)).not.toContain("brand-logo-badge");
    }
    // Sidebar azul-marinho sempre: ícone com contorno. Recibo/impressão
    // em fundo claro mantêm o ícone azul v3.
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain("BRAND_ASSETS.iconOutline");
    for (const path of [
      "app/pagamento/recibo/[id]/page.tsx",
      "components/professor-courses-list.tsx",
    ]) {
      const source = read(path);
      expect(source).toContain("BRAND_ASSETS.iconBlue");
      expect(source).not.toContain("iconPWhiteRed");
    }
    expect(read("lib/certificate-pdf.ts")).toContain("logo-horizontal-v5.png");
  });

  it("OG/Twitter usam OG 1200x630 e Stripe a horizontal v5", () => {
    expect(read("lib/brand-assets.ts")).toContain('horizontal: "/api/brand/logo-horizontal-v5.png"');
    expect(read("app/layout.tsx")).toContain("BRAND_ASSETS.og");
    expect(read("lib/stripe.ts")).toContain("BRAND_ASSETS.horizontal");
  });
});

describe("artigo Past simple revisado", () => {
  const article = STATIC_ARTICLES[0];

  it("mantém slug, título e publicação, com texto na voz do Anderson", () => {
    expect(article.slug).toBe("past-simple-conte-sua-historia");
    expect(article.title).toContain("Past simple");
    expect(article.content).toContain("Em sala, a cena se repete");
    expect(article.content).toContain("did + verbo no presente, sempre");
    expect(article.content).toContain("Gabarito:");
    expect(article.content).toContain("Quer ser meu aluno? Fale comigo.");
    expect(article.content).not.toMatch(/fluência garantida|domine o inglês em|desbloqueie/i);
  });

  it("migração é idempotente, só UPDATE pelo slug, sem apagar post", () => {
    const migration = read("drizzle/migrations/0093_artigo_past_simple_revisado.sql");
    expect(migration).toContain('UPDATE "articles"');
    expect(migration).toContain("past-simple-conte-sua-historia");
    expect(migration).toContain("Em sala, a cena se repete");
    expect(migration).not.toMatch(/\bDELETE\b|\bINSERT\b|\bDROP\b/i);
  });
});

describe("áreas internas: fonte, menu e estados", () => {
  it("fonte mínima de 16px cobre text-sm e tamanhos arbitrários", () => {
    const styles = read("app/globals.css");
    expect(styles).toContain(".text-xs, .text-sm");
    expect(styles).toContain(".text-\\[10px\\]");
    expect(styles).toContain(".text-\\[15px\\]");
    expect(styles).toContain("overscroll-behavior-x: contain");
  });

  it("menu inclui órfãs principais e meus-cursos sem duplicar relatórios", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    for (const href of [
      "/dashboard/anotacoes",
      "/dashboard/speaking",
      "/dashboard/trilha",
      "/dashboard/compras",
      "/professor/cursos",
      "/admin/aulas",
      "/admin/forum",
      "/admin/reviews",
    ]) {
      expect(shell).toContain(`href: "${href}"`);
    }
    expect(shell).not.toContain('href: "/admin/relatorios"');
    // Fase 2A: meus-cursos voltou ao menu do aluno (Meus estudos), uma vez só.
    expect(shell.match(/href: "\/dashboard\/meus-cursos"/g)).toHaveLength(1);
    expect(shell).not.toContain("backdrop-blur");
  });

  it("estado vazio/erro padrão renderiza texto e ação", () => {
    const empty = renderToStaticMarkup(
      React.createElement(PanelEmptyState, { title: "Nada por aqui", description: "Volte depois." }),
    );
    expect(empty).toContain("Nada por aqui");
    expect(empty).toContain("text-base");
    const error = renderToStaticMarkup(
      React.createElement(PanelErrorState, { message: "Falhou.", onRetry: () => undefined }),
    );
    expect(error).toContain("Falhou.");
    expect(error).toContain("Tentar novamente");
  });
});

describe("WhatsApp Business gratuito", () => {
  it("site monta mensagem para o número certo", () => {
    expect(CONTACT_WHATSAPP_URL).toBe("https://wa.me/5571991222257");
  });

  it("documento tem textos prontos sem preço/horário inventado", () => {
    const doc = read("docs/whatsapp-business-gratuito.md");
    for (const shortcut of ["/experimental", "/planos", "/materiais", "/teste"]) {
      expect(doc).toContain(shortcut);
    }
    expect(doc).toContain("71 99122-2257");
    expect(doc).toContain("Terças e sábados");
    expect(doc).not.toMatch(/R\$\s?\d/);
  });
});
