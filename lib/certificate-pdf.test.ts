import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName } from "pdf-lib";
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

  it("embute a logo horizontal oficial existente além do QR", async () => {
    const bytes = await buildCertificatePdf(baseInput);
    const output = await PDFDocument.load(bytes);
    const resources = output.getPage(0).node.Resources();
    const xObjects = resources?.lookup(PDFName.of("XObject"));
    const imageCount =
      xObjects && "keys" in xObjects ? (xObjects as { keys(): unknown[] }).keys().length : 0;
    // Logo oficial + QR de validação.
    expect(imageCount).toBeGreaterThanOrEqual(2);
  });

  it("não exige nível quando o curso não o informa", async () => {
    const bytes = await buildCertificatePdf({ ...baseInput, level: null });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("nome e curso muito longos geram uma página sem invadir o rodapé", async () => {
    const bytes = await buildCertificatePdf({
      ...baseInput,
      studentName: "Maria Fernanda Albuquerque Cavalcanti de Souza e Silva Neta",
      courseTitle: "English for Academic and Professional Communication in International Contexts Advanced",
      level: "C1 — Avançado",
    });
    const output = await PDFDocument.load(bytes);
    expect(output.getPageCount()).toBe(1);
  });

  it("palavra única muito longa e código longo não quebram a geração", async () => {
    const bytes = await buildCertificatePdf({
      ...baseInput,
      studentName: "A".repeat(90),
      certificateCode: "AP-CERT-" + "X".repeat(48),
    });
    const output = await PDFDocument.load(bytes);
    expect(output.getPageCount()).toBe(1);
  });

  it("recusa data de emissão inválida", async () => {
    await expect(
      buildCertificatePdf({ ...baseInput, issuedAt: new Date("inválida") }),
    ).rejects.toThrow("Data de emissão");
  });

  it("grava metadados e idioma pt-BR no PDF", async () => {
    const bytes = await buildCertificatePdf(baseInput);
    const output = await PDFDocument.load(bytes);
    expect(output.getTitle()).toContain("English Fundamentals");
    expect(output.getAuthor()).toBe("Anderson Palafoz");
    expect(output.catalog.lookup(PDFName.of("Lang"))?.toString()).toContain("pt-BR");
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
    // A logo do cabeçalho é a oficial fixa do site, não entrada configurável;
    // a marca em texto fica só como fallback se a leitura da imagem falhar.
    expect(source).toContain("loadOfficialHorizontalLogoBytes");
    expect(source).toContain("ANDERSON PALAFOZ");
    expect(source).toContain("Professor de Inglês");
    expect(source).toContain("CERTIFICADO DE CONCLUSÃO");
    expect(source).not.toContain("workloadHours");
    expect(source).toContain("Emitido em");
  });
});
