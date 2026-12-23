import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8");

describe("external class deletion safeguards", () => {
  const manager = read("components/external-classes-manager.tsx");
  const confirmDialog = read("components/confirm-dialog.tsx");
  const route = read("app/api/professor/external-classes/route.ts");

  it("opens an accessible confirmation dialog before issuing the destructive request", () => {
    expect(manager).toContain("pendingAction");
    expect(manager).toContain("ConfirmDialog");
    expect(manager).toContain("Excluir definitivamente");
    expect(manager).toContain('requestAction(item.id, "permanentDeleteClass")');
    expect(manager).not.toContain("window.confirm(");
    expect(confirmDialog).toContain('role="alertdialog"');
    expect(confirmDialog).toContain('aria-modal="true"');
    expect(confirmDialog).toContain("aria-labelledby");
  });

  it("keeps server-side ownership and trash/permanent deletion for external classes", () => {
    expect(route).toContain('action === "deleteClass"');
    expect(route).toContain('action === "restoreClass"');
    expect(route).toContain('action === "permanentDeleteClass"');
    expect(route).toContain("const canManageClass = (classId: number, ownerId: number)");
    expect(route).toContain("ownerId === teacher.id || delegatedClassIds.has(classId)");
    expect(route).toContain("deletedAt");
  });
});

describe("homepage content contract", () => {
  const page = read("app/page.tsx");
  const experience = read("components/homepage-experience.tsx");
  const hero = read("components/homepage-hero.tsx");
  const credibility = read("components/homepage-credibility-strip.tsx");
  const footer = read("components/footer.tsx");

  it("passes fixed hero copy to the client component without a CMS", () => {
    expect(page).not.toContain("getCmsContent");
    expect(page).toContain("heroTitle={heroTitle}");
    expect(page).toContain('const heroTitle = "Inglês com estrutura, conversa e acompanhamento de perto.";');
    expect(experience).toContain("<HomepageHero title={heroTitle} eyebrow={heroEyebrow} subtitle={heroSubtitle} />");
    expect(hero).toContain("HomepageHero({ title, eyebrow");
    expect(hero).toContain("{title}");
  });

  it("preserves readable contrast for the WhatsApp CTA in dark mode", () => {
    const styles = read("app/globals.css");
    expect(hero).toContain("homepage-hero-primary-cta");
    expect(styles).toContain(".dark .homepage .homepage-hero-primary-cta");
    expect(styles).toContain("background-color: #ffffff !important");
  });

  it("uses the Portuguese home label in the footer navigation", () => {
    expect(footer).toContain('["Início", "/"]');
    expect(footer).not.toContain('["Home", "/"]');
  });

  it("shows only verified academic and learning-scope claims", () => {
    expect(credibility).toContain("Licenciado em Letras — UFBA");
    expect(credibility).toContain("Aulas em Salvador, do básico ao intermediário");
    expect(credibility).toContain("Aulas do A1 ao B2");
    expect(credibility).toContain("Materiais autorais que podem avançar até C1 e C2");
  });
});
