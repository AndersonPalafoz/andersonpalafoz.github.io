import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { readFileSync } from "node:fs";
import { buildCertificatePdf } from "@/lib/certificate-pdf";

describe("certificado PDF de modelo único", () => {
  const baseInput = {
    studentName: "Ana Souza",
    courseTitle: "English Fundamentals",
    level: "B1",
    issuedAt: new Date("2026-08-16T03:00:00Z"),
    certificateCode: "AP-CERT-1-2-ABC12345",
  };

  it("gera um PDF válido de uma página com os dados do aluno e do curso", async () => {
    const bytes = await buildCertificatePdf(baseInput);
    expect(bytes.length).toBeGreaterThan(500);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const output = await PDFDocument.load(bytes);
    expect(output.getPageCount()).toBe(1);
  });

  it("não exige nível nem carga horária quando o curso não os informa", async () => {
    const bytes = await buildCertificatePdf({
      ...baseInput,
      level: null,
      workloadHours: null,
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("recusa nome, curso ou código vazios em vez de inventar dados", async () => {
    await expect(buildCertificatePdf({ ...baseInput, studentName: " " })).rejects.toThrow(
      "Nome do aluno",
    );
    await expect(buildCertificatePdf({ ...baseInput, courseTitle: "" })).rejects.toThrow(
      "Nome do curso",
    );
    await expect(buildCertificatePdf({ ...baseInput, certificateCode: "" })).rejects.toThrow(
      "Código do certificado",
    );
  });

  it("não aceita variantes, fundos, instituição, composição ou assinatura", () => {
    const source = readFileSync(new URL("./certificate-pdf.ts", import.meta.url), "utf8");
    for (const forbidden of [
      "templateBackgroundBytes",
      "institutionName",
      "composition",
      "fieldMappings",
      "signatureImageBytes",
      "includeSiteBranding",
      "logoBytes",
      "studentCpf",
      "coordinatorName",
    ]) {
      expect(source).not.toContain(forbidden);
    }
    expect(source).toContain("ANDERSON PALAFOZ");
    expect(source).toContain("Professor de Inglês");
    expect(source).toContain("CERTIFICADO DE CONCLUSÃO");
    expect(source).not.toContain("workloadHours || 40");
  });
});
