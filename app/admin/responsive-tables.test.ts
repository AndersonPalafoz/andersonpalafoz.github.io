import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("tabelas administrativas em smartphones", () => {
  it("mantém relatórios completos em cartões móveis e em tabela a partir do desktop", () => {
    const page = read("app/admin/relatorios/page.tsx");

    expect(page).toContain('space-y-3 md:hidden');
    expect(page).toContain('hidden overflow-x-auto md:block');
    expect(page).toContain('Nenhum aluno encontrado para os filtros atuais.');
    expect(page).toContain('Nenhum professor encontrado para os filtros atuais.');
    expect(page).toContain('Nenhum curso encontrado para os filtros atuais.');
    expect(page).toContain('grid grid-cols-1 gap-2 text-center text-xs sm:grid-cols-3');
  });

  it("certificados emitidos são cartões de leitura responsivos, sem lote ou exclusão", () => {
    const certificates = read("components/certificate-issued-list.tsx");

    expect(certificates).toContain("Certificados emitidos");
    expect(certificates).toContain("somente para consulta e download");
    expect(certificates).toContain("Buscar aluno, curso ou código");
    expect(certificates).toContain("Baixar PDF");
    expect(certificates).not.toContain("Selecionar página");
    expect(certificates).not.toContain("bulk-delete");
    expect(certificates).not.toContain("/api/user/certificates/batch-download");
  });
});
