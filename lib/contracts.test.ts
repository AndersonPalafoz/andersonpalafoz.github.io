import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  CONTRACT_TEMPLATES,
  canAccessContractCopy,
  getContractTemplate,
} from "./contracts";
import { buildContractTemplatePdf, buildStudentContractCopyPdf } from "./contract-pdf";

describe("contratos — modelos", () => {
  it("cobre todos os formatos e possibilidades", () => {
    expect(CONTRACT_TEMPLATES.map((template) => template.key)).toEqual([
      "individual-online",
      "presencial",
      "turma-online",
      "experimental",
      "materiais",
      "condicao-especial",
      "menor-responsavel",
      "resumo-aceite",
    ]);
  });

  it("turma deixa claro preço por aluno/mês e hora", () => {
    const turma = getContractTemplate("turma-online")!;
    expect(turma.priceReference).toContain("R$ 450 por aluno/mês");
    expect(turma.priceReference).toContain("R$ 56,25/hora");
  });

  it("condição especial acumula em fases sem expor código", () => {
    const text = getContractTemplate("condicao-especial")!.clauses.join(" ");
    expect(text).toContain("40% na primeira mensalidade e 20% nas demais");
    expect(text).toContain("52%");
    expect(text).toContain("código do cupom nunca é escrito");
  });
});

describe("contratos — autorização da cópia individual", () => {
  it("aluno só acessa a própria cópia", () => {
    expect(canAccessContractCopy({ viewerId: 7, viewerRole: "user", ownerId: 7 })).toBe(true);
    expect(canAccessContractCopy({ viewerId: 8, viewerRole: "user", ownerId: 7 })).toBe(false);
  });

  it("professor só acessa contrato de curso gerenciado; admin é global; prévia aluno não", () => {
    // Papel de professor sozinho NÃO libera contrato de aluno alheio.
    expect(canAccessContractCopy({ viewerId: 1, viewerRole: "professor", ownerId: 7 })).toBe(false);
    expect(
      canAccessContractCopy({ viewerId: 1, viewerRole: "professor", ownerId: 7, courseId: 10, managedCourseIds: [11] }),
    ).toBe(false);
    expect(
      canAccessContractCopy({ viewerId: 1, viewerRole: "professor", ownerId: 7, courseId: 10, managedCourseIds: [10] }),
    ).toBe(true);
    expect(canAccessContractCopy({ viewerId: 1, viewerRole: "admin", ownerId: 7 })).toBe(true);
    expect(canAccessContractCopy({ viewerId: 1, viewerRole: "super_admin", ownerId: 7 })).toBe(true);
    expect(
      canAccessContractCopy({
        viewerId: 1,
        viewerRole: "super_admin",
        ownerId: 7,
        previewStudent: true,
      }),
    ).toBe(false);
  });
});

describe("contratos — PDF", () => {
  it("gera PDF válido do modelo e da cópia individual", async () => {
    const template = getContractTemplate("turma-online")!;
    const modelPdf = await buildContractTemplatePdf(template);
    const copyPdf = await buildStudentContractCopyPdf(
      {
        studentName: "Aluna Exemplo",
        courseTitle: "Inglês A2",
        courseLevel: "A2",
        modality: "turma",
        enrolledAt: new Date("2026-12-26T12:00:00Z"),
        status: "Ativa",
        priceReference: "R$ 450,00",
        copyNumber: "AP-42",
      },
      template,
    );
    for (const bytes of [modelPdf, copyPdf]) {
      expect(Buffer.from(bytes.slice(0, 4)).toString()).toBe("%PDF");
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
    }
  });
});
