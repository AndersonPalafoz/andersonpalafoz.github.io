import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MATERIAIS_VITRINE } from "@/components/materiais-vitrine";
import { PAYMENT_LINKS_VITRINE, PAYMENT_LINK_NOTA } from "@/lib/payment-links-vitrine";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

/**
 * F7/F8 (auditoria 24/12/2026): órfã resolvida é órfã com entrada,
 * chamador ou decisão registrada em docs/orfas-f7-f8.md — nunca rota
 * viva esquecida. Payment Link sem URL pública até reverificação.
 */
describe("F7 páginas órfãs", () => {
  it("fórum tem entrada no rodapé e na área do aluno, seguindo noindex", () => {
    expect(read("components/footer.tsx")).toContain('["Fórum de dúvidas", "/forum"]');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain(
      '{ href: "/forum", label: "Fórum de dúvidas"',
    );
    expect(read("app/forum/layout.tsx")).toContain("index: false");
  });

  it("boletim é alcançável da ficha única, só no contexto externo", () => {
    const ficha = read("app/professor/alunos/ficha/page.tsx");
    expect(ficha).toContain("/professor/boletim/${enrollment.externalStudentId}");
    expect(ficha).toContain("Abrir boletim completo");
  });

  it("relatórios gerais e acadêmicos têm entradas distintas no menu", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain('{ href: "/admin/relatorios", label: "Estatísticas gerais"');
    expect(shell).toContain(
      '{ href: "/admin/relatorios-academicos", label: "Relatórios acadêmicos"',
    );
  });

  it("depoimentos segue órfã intencional: sem link no rodapé/menu", () => {
    expect(read("components/footer.tsx")).not.toContain("/depoimentos");
    expect(read("app/dashboard/dashboard-shell.tsx")).not.toContain("/depoimentos");
    expect(read("docs/orfas-f7-f8.md")).toContain("Órfã intencional");
  });
});

describe("F8 APIs sem chamador", () => {
  it("contadores e iCal ganharam chamador real", () => {
    const center = read("components/admin-action-center.tsx");
    expect(center).toContain('fetch("/api/admin/messages/count"');
    expect(center).toContain('fetch("/api/admin/trash-count"');
    expect(read("app/professor/turmas-externas/page.tsx")).toContain(
      'href="/api/professor/external-classes/ical"',
    );
  });

  it("contador de mensagens não finge zero em erro", () => {
    const route = read("app/api/admin/messages/count/route.ts");
    expect(route).toContain("status: 500");
    expect(route).not.toContain("unread: 0, total: 0");
  });

  it("APIs mantidas sem UI seguem com guarda e decisão registrada", () => {
    const guards: Array<[string, string]> = [
      ["app/api/admin/articles/route.ts", "requireAdmin"],
      ["app/api/admin/media/route.ts", "requireTeacherOrAdmin"],
      ["app/api/admin/users/batch/route.ts", "requireAdmin"],
      ["app/api/admin/external-students/access/route.ts", "requireTeacherOrAdmin"],
      ["app/api/messages/route.ts", "requireApprovedUser"],
      ["app/api/leaderboard/route.ts", "isApprovedStudentSession"],
      ["app/api/apis/books/route.ts", "rateLimited"],
      ["app/api/apis/dictionary/route.ts", "rateLimited"],
      ["app/api/apis/images/route.ts", "rateLimited"],
    ];
    const doc = read("docs/orfas-f7-f8.md");
    for (const [path, guard] of guards) {
      expect(read(path), path).toContain(guard);
      expect(doc, path).toContain(path.replace("app", "").replace("/route.ts", ""));
    }
  });
});

describe("Payment Links da vitrine", () => {
  it("registro bate com os 3 materiais pagos e preços da vitrine", () => {
    const pagos = MATERIAIS_VITRINE.filter((material) => material.preco);
    expect(pagos.map((material) => material.slug).sort()).toEqual(
      PAYMENT_LINKS_VITRINE.map((link) => link.slug).sort(),
    );
    for (const link of PAYMENT_LINKS_VITRINE) {
      expect(pagos.find((material) => material.slug === link.slug)?.preco).toBe(link.preco);
    }
  });

  it("nenhuma URL de Payment Link não verificada na vitrine; regra do cupom explícita", () => {
    for (const path of [
      "components/materiais-vitrine.tsx",
      "app/materiais/vitrine/[slug]/page.tsx",
      "lib/payment-links-vitrine.ts",
    ]) {
      expect(read(path), path).not.toContain("buy.stripe.com");
    }
    expect(PAYMENT_LINK_NOTA).toContain("Cupom do site não se aplica");
    expect(read("components/materiais-vitrine.tsx")).toContain("PAYMENT_LINK_NOTA");
    expect(read("app/materiais/vitrine/[slug]/page.tsx")).toContain("PAYMENT_LINK_NOTA");
  });
});
