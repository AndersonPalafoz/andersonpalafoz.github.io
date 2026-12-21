import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (relative: string) => fs.readFileSync(path.join(process.cwd(), relative), "utf8");
const fichaPage = read("app/professor/alunos/ficha/page.tsx");
const diretorioPage = read("app/professor/alunos/diretorio/page.tsx");
const fichaRoute = read("app/api/professor/student-record/route.ts");
const importRoute = read("app/api/professor/student-records/import/route.ts");
const alunosPage = read("app/professor/alunos/page.tsx");

describe("ficha única do aluno", () => {
  it("é página única com solicitação, matrículas, presença, notas, tarefas, speaking, certificados, pagamento e histórico", () => {
    for (const section of [
      "Ficha única do aluno",
      "Matrículas, turmas, presença, notas e pagamento",
      "Correção escrita de tarefa",
      "Speaking",
      "Certificados de conclusão",
      "Comunicação e histórico",
      "Saldo do pacote",
    ]) {
      expect(fichaPage).toContain(section);
    }
    expect(alunosPage).toContain("Abrir ficha única");
    expect(alunosPage).not.toContain('href="/professor/boletim"');
  });

  it("comunicação é interna sem e-mail e WhatsApp é o número publicado", () => {
    expect(fichaRoute).toContain("directMessages");
    expect(fichaRoute).not.toContain("sendEmailNotification");
    expect(fichaRoute).toContain("Nenhum e-mail foi enviado");
    expect(fichaPage).toContain("ANDERSON_WHATSAPP_DISPLAY");
  });

  it("correção escrita não inventa nota", () => {
    expect(fichaRoute).toContain("nenhuma nota foi inventada");
    expect(fichaRoute).not.toContain("Math.random");
    expect(fichaPage).toContain("Nota (opcional, 0–100)");
  });

  it("importação tem preview antes de gravar e revalida no servidor", () => {
    expect(importRoute).toContain("body.confirm !== true");
    expect(importRoute).toContain("validateImportRows");
    expect(diretorioPage).toContain("Ver preview (não grava)");
    expect(diretorioPage).toContain("Confirmar importação");
  });

  it("diretório filtra e exporta alunos, presença, notas e turmas", () => {
    for (const label of ["Pagamento atrasado", "Certificado pendente", "Última atividade", "Tipo de curso", "Exportar planilha"]) {
      expect(diretorioPage).toContain(label);
    }
    for (const dataset of ["alunos", "presenca", "notas", "turmas"]) {
      expect(diretorioPage).toContain(`"${dataset}"`);
    }
  });

  it("fonte mínima de 16px nas páginas novas", () => {
    for (const page of [fichaPage, diretorioPage]) {
      expect(page).not.toMatch(/text-(xs|sm)\b/);
      expect(page).not.toMatch(/text-\[(1[0-5]|[0-9])px\]/);
    }
  });
});
