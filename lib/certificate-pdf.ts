import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFPage,
  type PDFFont,
} from "pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  parseCertificateComposition,
  resolveCertificateText,
  type CertificateComposition,
  type CertificateFieldKey,
} from "@/lib/certificate-composition";
import { drawCertificateComposition } from "@/lib/certificate-pdf-composition";
import { generateCertificateQrDataUrl } from "@/lib/certificate-qr";

export type CertificateFieldMapping = {
  x: number;
  y: number;
  size?: number;
  maxWidth?: number;
  color?: string;
  weight?: "normal" | "bold";
  align?: "left" | "center" | "right";
};

export interface CertificatePdfInput {
  studentName: string;
  courseTitle: string;
  level: string;
  issuedAt: Date;
  certificateCode: string;
  workloadHours?: number;
  signatureImageBytes?: Uint8Array;
  logoBytes?: Uint8Array;
  /** Decisão explícita: true adiciona a identidade do site; false não adiciona. */
  includeSiteBranding?: boolean;
  institutionName?: string;
  /** PDF ou PNG/JPG de terceiros usado como fundo do certificado. */
  templateBackgroundBytes?: Uint8Array;
  /** Estado único salvo pelo editor e reutilizado na prévia e na emissão. */
  composition?: CertificateComposition;
  /** Coordenadas opcionais para campos de modelos institucionais. */
  studentCpf?: string;
  period?: string;
  coordinatorName?: string;
  fieldMappings?: Partial<
    Record<
      | "studentName"
      | "courseTitle"
      | "level"
      | "issuedAt"
      | "certificateCode"
      | "workloadHours"
      | "studentCpf"
      | "period"
      | "coordinatorName"
      | "institutionName",
      CertificateFieldMapping
    >
  >;
}

function hasSignature(bytes: Uint8Array, signature: number[]) {
  return signature.every((byte, index) => bytes[index] === byte);
}

function isPdf(bytes: Uint8Array) {
  return hasSignature(bytes, [0x25, 0x50, 0x44, 0x46]);
}

function isPng(bytes: Uint8Array) {
  return hasSignature(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}

function isJpeg(bytes: Uint8Array) {
  return hasSignature(bytes, [0xff, 0xd8, 0xff]);
}

/**
 * Somente PDF, PNG e JPEG podem ser usados como uma página de fundo pelo
 * pdf-lib. Arquivos DOCX continuam sendo modelos de campos, mas precisam usar
 * a composição institucional gerada para não suprimir a moldura e o cabeçalho.
 */
export function hasRenderableCertificateTemplateBackground(
  bytes: Uint8Array | undefined
) {
  return Boolean(bytes?.length) && (isPdf(bytes!) || isPng(bytes!) || isJpeg(bytes!));
}

function drawTextAt(
  page: PDFPage,
  font: PDFFont,
  text: string,
  mapping: CertificateFieldMapping | undefined,
  fallback: { x: number; y: number; size: number; maxWidth?: number },
  color: ReturnType<typeof rgb>
) {
  page.drawText(text, {
    x: mapping?.x ?? fallback.x,
    y: mapping?.y ?? fallback.y,
    size: mapping?.size ?? fallback.size,
    maxWidth: mapping?.maxWidth ?? fallback.maxWidth,
    font,
    color,
  });
}

export async function buildCertificatePdf(input: CertificatePdfInput) {
  const pdf = await PDFDocument.create();
  const includeBranding = input.includeSiteBranding ?? true;
  const hasTemplateBackground = hasRenderableCertificateTemplateBackground(
    input.templateBackgroundBytes
  );
  const composition = input.composition ? parseCertificateComposition(input.composition) : null;

  if (hasTemplateBackground && isPdf(input.templateBackgroundBytes!)) {
    try {
      const templatePdf = await PDFDocument.load(input.templateBackgroundBytes!);
      const [templatePage] = await pdf.copyPages(templatePdf, [0]);
      pdf.addPage(templatePage);
    } catch (error) {
      console.warn("Certificate PDF template could not be loaded; using generated composition", error);
      pdf.addPage([842, 595]);
    }
  } else if (hasTemplateBackground && (isPng(input.templateBackgroundBytes!) || isJpeg(input.templateBackgroundBytes!))) {
    const page = pdf.addPage([842, 595]);
    try {
      const image = isPng(input.templateBackgroundBytes!)
        ? await pdf.embedPng(input.templateBackgroundBytes!)
        : await pdf.embedJpg(input.templateBackgroundBytes!);
      page.drawImage(image, { x: 0, y: 0, width: 842, height: 595 });
    } catch (error) {
      console.warn("Certificate raster template could not be embedded; using generated composition", error);
    }
  } else {
    pdf.addPage([842, 595]);
  }

  const page = pdf.getPage(0);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const monoBold = await pdf.embedFont(StandardFonts.CourierBold);
  const red = rgb(0.86, 0.08, 0.12);
  const ink = rgb(0.2, 0.2, 0.2);
  const graphite = rgb(0.14, 0.16, 0.19);
  const muted = rgb(0.36, 0.39, 0.43);
  const lineColor = includeBranding ? red : ink;

  if (!hasTemplateBackground) {
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 842,
      height: 595,
      color: rgb(1, 1, 1),
    });
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 18,
      height: 595,
      color: lineColor,
    });
    page.drawRectangle({
      x: 824,
      y: 0,
      width: 18,
      height: 595,
      color: lineColor,
    });

    if (includeBranding) {
      page.drawText("ANDERSON PALAFOZ", {
        x: 155,
        y: 520,
        size: 15,
        font: bold,
        color: red,
      });
      page.drawText("CERTIFICADO DE CONCLUSÃO", {
        x: 70,
        y: 455,
        size: 31,
        font: bold,
        color: graphite,
      });
    } else {
      const institutionLabel =
        input.institutionName?.trim().toUpperCase() || "CERTIFICADO ACADÊMICO";
      page.drawText(institutionLabel, {
        x: 70,
        y: 520,
        size: 15,
        font: bold,
        color: ink,
      });
      page.drawText("CERTIFICADO DE PARTICIPAÇÃO E CONCLUSÃO", {
        x: 70,
        y: 455,
        size: 26,
        font: bold,
        color: graphite,
      });
    }
  }

  if (!composition) {
  const issuedAtText = input.issuedAt.toLocaleDateString("pt-BR");
  const workloadText = `${input.workloadHours || 40} horas`;
  const mappings = input.fieldMappings || {};

  drawTextAt(
    page,
    regular,
    "Certificamos que",
    undefined,
    { x: 70, y: 402, size: 16 },
    muted
  );
  drawTextAt(
    page,
    bold,
    input.studentName,
    mappings.studentName,
    { x: 70, y: 355, size: 28, maxWidth: 700 },
    graphite
  );
  if (input.studentCpf) {
    drawTextAt(
      page,
      regular,
      `CPF: ${input.studentCpf}`,
      mappings.studentCpf,
      { x: 70, y: 320, size: 12, maxWidth: 300 },
      muted
    );
  }
  page.drawLine({
    start: { x: 70, y: 342 },
    end: { x: 772, y: 342 },
    thickness: 1.5,
    color: lineColor,
  });
  drawTextAt(
    page,
    regular,
    "concluiu com aproveitamento o curso",
    undefined,
    { x: 70, y: 300, size: 16 },
    muted
  );
  drawTextAt(
    page,
    bold,
    input.courseTitle,
    mappings.courseTitle,
    { x: 70, y: 258, size: 23, maxWidth: 700 },
    graphite
  );
  drawTextAt(
    page,
    regular,
    `Nível: ${input.level}  •  Carga Horária: ${workloadText}${input.period ? `  •  Período: ${input.period}` : ""}`,
    mappings.level,
    { x: 70, y: 218, size: 14 },
    muted
  );
  if (input.coordinatorName) {
    drawTextAt(
      page,
      bold,
      input.coordinatorName,
      mappings.coordinatorName,
      { x: 500, y: 140, size: 11, maxWidth: 240 },
      graphite
    );
  }
  drawTextAt(
    page,
    regular,
    `Data de Conclusão e Emissão: ${issuedAtText}`,
    mappings.issuedAt,
    { x: 70, y: 155, size: 13 },
    muted
  );
  drawTextAt(
    page,
    regular,
    `Código de autenticidade: ${input.certificateCode}`,
    mappings.certificateCode,
    { x: 70, y: 125, size: 11 },
    muted
  );

  if (includeBranding) {
    page.drawText(
      `Validação online: https://andersonpalafoz.vercel.app/verificar/${input.certificateCode}`,
      { x: 70, y: 105, size: 10, font: bold, color: red }
    );
  } else {
    page.drawText("Documento emitido para fins acadêmicos e institucionais.", {
      x: 70,
      y: 105,
      size: 10,
      font: regular,
      color: muted,
    });
  }

  } else {
    await drawCertificateComposition(
      pdf,
      page,
      regular,
      bold,
      composition,
      { ...input, hasTemplateBackground },
      includeBranding,
      { serif, serifBold, mono, monoBold }
    );
  }

  const compositionHasSiteLogo = Boolean(
    composition?.elements.some(element => element.type === "image" && element.isSiteBranding)
  );
  // A logo deve ser aplicada após a composição: o painel/moldura de fundo dos
  // presets não pode encobrir a marca institucional durante a exportação.
  if (includeBranding && input.logoBytes?.length && !compositionHasSiteLogo) {
    try {
      let logo;
      try {
        logo = await pdf.embedPng(input.logoBytes);
      } catch {
        logo = await pdf.embedJpg(input.logoBytes);
      }
      page.drawImage(logo, {
        x: 70,
        y: 480,
        width: 64,
        height: 64,
        opacity: 0.96,
      });
    } catch (error) {
      console.error("Failed to embed site logo in certificate PDF", error);
    }
  }

  if (input.signatureImageBytes?.length) {
    try {
      let image;
      try {
        image = await pdf.embedPng(input.signatureImageBytes);
      } catch {
        image = await pdf.embedJpg(input.signatureImageBytes);
      }
      page.drawImage(image, { x: 560, y: 140, width: 160, height: 50 });
    } catch (error) {
      console.error("Failed to embed signature image in PDF", error);
    }
  }

  const signerTitle = includeBranding
    ? "Anderson Palafoz · Ensino de Inglês"
    : input.institutionName || "Coordenação Acadêmica";
  page.drawText(signerTitle, {
    x: 560,
    y: 115,
    size: 12,
    font: bold,
    color: graphite,
  });
  page.drawLine({
    start: { x: 560, y: 135 },
    end: { x: 772, y: 135 },
    thickness: 1,
    color: graphite,
  });
  page.drawText(input.signatureImageBytes?.length ? "Documento digital assinado" : "Documento digital verificável pelo código", {
    x: 560,
    y: 98,
    size: 10,
    font: regular,
    color: muted,
  });

  // O QR permanece presente em todos os modelos, inclusive institucionais e externos.
  // A decisão de branding controla a logo e a identificação visual, não a autenticidade.
  try {
    const qrDataUrl = await generateCertificateQrDataUrl(input.certificateCode, { width: 180, margin: 1 });
    const qrImage = await pdf.embedPng(qrDataUrl);
    page.drawImage(qrImage, { x: 710, y: 32, width: 72, height: 72 });
    page.drawText("Validar documento", {
      x: 710,
      y: 24,
      size: 7,
      font: regular,
      color: muted,
    });
  } catch (error) {
    console.error("Failed to embed certificate verification QR code", error);
  }

  return pdf.save();
}
