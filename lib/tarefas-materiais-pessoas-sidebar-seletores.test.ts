import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { safeTaskAttachmentUrl, sanitizeTaskMetadata } from "./task-metadata";

const root = resolve(__dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("tarefas/materiais/pessoas/sidebar/seletores", () => {
  it("anexo de tarefa só aceita https e metadata malformada não quebra a lista", () => {
    expect(safeTaskAttachmentUrl("javascript:alert(1)")).toBeNull();
    expect(safeTaskAttachmentUrl("http://example.com/a.pdf")).toBeNull();
    expect(safeTaskAttachmentUrl("https://example.com/a.pdf")).toContain("https://");
    expect(sanitizeTaskMetadata({
      tag: " Urgente ", status: "completed", order: 2.9,
      subtasks: [{ id: "a", title: " Ler ", completed: true }, { title: "" }, "lixo"],
      attachments: [{ id: "x", name: "PDF", url: "javascript:alert(1)" }, { id: "y", name: "Ok", url: "https://example.com" }],
    })).toEqual({
      tag: "Urgente", status: "completed", order: 2,
      subtasks: [{ id: "a", title: "Ler", completed: true }],
      attachments: [{ id: "y", name: "Ok", url: "https://example.com/" }],
    });
  });

  it("tarefas carregam mesmo se cursos/ofertas falharem e têm seletor de tipo", () => {
    const page = read("app/professor/tarefas/page.tsx");
    expect(page).toContain("Promise.allSettled");
    expect(page).toContain("coursesError");
    expect(page).toContain('id="task-type"');
    expect(page).toContain('sortBy === "manual"');
    expect(page).toContain("safeTaskAttachmentUrl");
  });

  it("materiais ignoram resposta obsoleta e API não projeta Stripe", () => {
    const manager = read("components/materials-manager.tsx");
    const route = read("app/api/admin/materials/route.ts");
    expect(manager).toContain("materialsRequestRef");
    expect(manager).toContain("trashRequestRef");
    expect(manager).toContain("A resposta dos materiais veio incompleta");
    expect(route).toContain("Oferta inválida");
    expect(route).toContain("canManageCourse(admin, selectedOffer.courseId)");
    expect(route).not.toContain("stripePriceId: material.stripePriceId");
  });

  it("pessoas: cartões até 2xl, professor aprovado e erro diferente de vazio", () => {
    const page = read("app/admin/usuarios/page.tsx");
    expect(page).toContain("xl:hidden");
    expect(page).toContain("hidden overflow-x-auto 2xl:block");
    expect(page).toContain('u.approvalStatus === "approved"');
    expect(page).toContain("Não foi possível carregar as pessoas");
    expect(page).toContain("Professor atual (indisponível)");
  });

  it("sidebar recolhe seções e só acende a rota mais específica", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    const css = read("app/globals.css");
    expect(shell).toContain("aria-expanded={isSectionOpen(section.label)}");
    expect(shell).toContain("sort((a, b) => b.href.length - a.href.length)");
    expect(css).toContain(".dashboard-frame select");
    expect(css).toContain("color-scheme: dark");
  });
});
