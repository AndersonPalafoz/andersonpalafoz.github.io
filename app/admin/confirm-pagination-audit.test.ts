import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

// Fase 2A (continuação): nenhum diálogo nativo nas áreas internas e
// listas admin longas paginadas no componente único.
const nativeDialogFiles = [
  "app/admin/cupons/page.tsx",
  "app/admin/cursos/page.tsx",
  "app/admin/forum/page.tsx",
  "app/admin/liberacao-acesso/page.tsx",
  "app/admin/reviews/page.tsx",
  "app/admin/usuarios/page.tsx",
  "components/certificate-issued-list.tsx",
  "components/materials-manager.tsx",
  "components/professor-courses-trash-manager.tsx",
];

describe("confirmações da marca sem diálogo nativo", () => {
  it("não usa confirm/prompt/alert nativos nos lotes convertidos", () => {
    for (const file of nativeDialogFiles) {
      const source = read(file);
      expect(source, file).not.toMatch(/\b(window\.)?(confirm|prompt|alert)\(/);
      expect(source, file).toContain("ConfirmDialog");
    }
  });

  it("exclusão definitiva de usuário exige digitar o e-mail no diálogo", () => {
    const usuarios = read("app/admin/usuarios/page.tsx");
    expect(usuarios).toContain("requireText={pendingPermanentDelete?.email");
    expect(usuarios).toContain("Digite o e-mail da conta para confirmar");
    const dialog = read("components/confirm-dialog.tsx");
    expect(dialog).toContain("busyLabel");
    expect(dialog).toContain("useModalA11y");
  });
});

describe("paginação única das listas admin", () => {
  const paginated: Array<[string, string]> = [
    ["app/admin/aulas/page.tsx", "aulas"],
    ["app/admin/blog/page.tsx", "artigos"],
    ["app/admin/forum/page.tsx", "tópicos"],
    ["app/admin/matriculas/page.tsx", "matrículas"],
    ["app/admin/medalhas/page.tsx", "medalhas"],
    ["app/admin/mensagens/page.tsx", "mensagens"],
  ];

  it("cada lista usa useListPagination + ListPagination de 20 em 20", () => {
    for (const [file, label] of paginated) {
      const source = read(file);
      expect(source, file).toContain("useListPagination(");
      expect(source, file).toContain(`itemLabel="${label}"`);
      expect(source, file).toContain(", 20,");
    }
  });

  it("aulas preserva o índice global para reordenar subir/descer", () => {
    const aulas = read("app/admin/aulas/page.tsx");
    expect(aulas).toContain("lessons.map((lesson, index) => ({ lesson, index }))");
    expect(aulas).toContain("moveLesson(index,");
  });

  it("botões de paginação têm alvo de toque de pelo menos 44px", () => {
    const pagination = read("components/list-pagination.tsx");
    expect(pagination).toContain("min-h-11");
    expect(pagination).toContain("Anterior");
    expect(pagination).toContain("Próxima");
  });
});
