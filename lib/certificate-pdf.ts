import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { generateCertificateQrDataUrl, getCertificateVerificationUrl } from "@/lib/certificate-qr";

/**
 * Modelo único de certificado do site.
 *
 * Não há variantes, fundos, instituições, composição, coordenadas ou
 * assinatura configuráveis. O PDF é preenchido somente com os dados reais
 * do aluno e do curso concluído; nível e carga horária só aparecem quando
 * existem no cadastro do curso.
 */
export interface CertificatePdfInput {
  studentName: string;
  courseTitle: string;
  level?: string | null;
  issuedAt: Date;
  certificateCode: string;
  workloadHours?: number | null;
}

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const MARGIN = 72;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const RED = rgb(181 / 255, 18 / 255, 27 / 255); // #B5121B
const INK = rgb(0.13, 0.15, 0.18);
const MUTED = rgb(0.36, 0.39, 0.43);
const LIGHT_LINE = rgb(0.88, 0.89, 0.91);

function requiredText(value: string, label: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) throw new Error(`${label} é obrigatório para emitir o certificado.`);
  return normalized;
}

function fitFontSize(font: PDFFont, text: string, preferredSize: number, minSize: number) {
  let size = preferredSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > CONTENT_WIDTH) {
    size -= 1;
  }
  return size;
}

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [text];
}

function drawCentered(
  page: PDFPage,
  font: PDFFont,
  text: string,
  y: number,
  size: number,
  color = INK,
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: (PAGE_WIDTH - width) / 2,
    y,
    size,
    font,
    color,
  });
}

function drawCenteredWrapped(
  page: PDFPage,
  font: PDFFont,
  text: string,
  firstBaseline: number,
  size: number,
  lineHeight: number,
  color = INK,
) {
  const lines = wrapText(font, text, size, CONTENT_WIDTH);
  lines.forEach((line, index) => {
    drawCentered(page, font, line, firstBaseline - index * lineHeight, size, color);
  });
  return firstBaseline - (lines.length - 1) * lineHeight;
}

export async function buildCertificatePdf(input: CertificatePdfInput) {
  const studentName = requiredText(input.studentName, "Nome do aluno");
  const courseTitle = requiredText(input.courseTitle, "Nome do curso");
  const certificateCode = requiredText(input.certificateCode, "Código do certificado");
  const level = input.level?.trim() || null;
  const workloadHours =
    typeof input.workloadHours === "number" &&
    Number.isFinite(input.workloadHours) &&
    input.workloadHours > 0
      ? input.workloadHours
      : null;

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);

  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 14, width: PAGE_WIDTH, height: 14, color: RED });
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: 14, color: RED });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: PAGE_WIDTH - 68,
    height: PAGE_HEIGHT - 68,
    borderColor: LIGHT_LINE,
    borderWidth: 1,
  });

  drawCentered(page, bold, "ANDERSON PALAFOZ", 500, 18, RED);
  drawCentered(page, regular, "Professor de Inglês", 476, 14, MUTED);
  drawCentered(page, bold, "CERTIFICADO DE CONCLUSÃO", 424, 30, INK);
  drawCentered(page, regular, "Certificamos que", 382, 16, MUTED);

  const studentSize = fitFontSize(bold, studentName, 30, 18);
  const studentBaseline = drawCenteredWrapped(page, bold, studentName, 344, studentSize, studentSize + 6);
  const ruleY = studentBaseline - 18;
  page.drawLine({
    start: { x: MARGIN + 70, y: ruleY },
    end: { x: PAGE_WIDTH - MARGIN - 70, y: ruleY },
    thickness: 1.5,
    color: RED,
  });

  drawCentered(page, regular, "concluiu o curso", ruleY - 34, 16, MUTED);
  const courseSize = fitFontSize(bold, courseTitle, 24, 16);
  const courseBaseline = drawCenteredWrapped(
    page,
    bold,
    courseTitle,
    ruleY - 68,
    courseSize,
    courseSize + 5,
  );

  const details = [
    level ? `Nível: ${level}` : null,
    workloadHours ? `Carga horária: ${workloadHours} horas` : null,
  ].filter((value): value is string => Boolean(value));

  let cursorY = courseBaseline - 34;
  if (details.length) {
    drawCentered(page, regular, details.join("  •  "), cursorY, 14, MUTED);
    cursorY -= 30;
  }

  const issuedAtText = input.issuedAt.toLocaleDateString("pt-BR", {
    timeZone: "America/Bahia",
  });
  drawCentered(page, regular, `Data de conclusão e emissão: ${issuedAtText}`, cursorY, 13, MUTED);

  page.drawLine({
    start: { x: MARGIN, y: 112 },
    end: { x: PAGE_WIDTH - MARGIN, y: 112 },
    thickness: 1,
    color: LIGHT_LINE,
  });
  page.drawText(`Código de autenticidade: ${certificateCode}`, {
    x: MARGIN,
    y: 88,
    size: 11,
    font: regular,
    color: MUTED,
  });
  page.drawText(getCertificateVerificationUrl(certificateCode), {
    x: MARGIN,
    y: 68,
    size: 10,
    font: bold,
    color: RED,
  });
  page.drawText("Documento digital verificável pelo código ou QR.", {
    x: MARGIN,
    y: 48,
    size: 10,
    font: italic,
    color: MUTED,
  });

  const qrDataUrl = await generateCertificateQrDataUrl(certificateCode, {
    width: 180,
    margin: 1,
  });
  const qrImage = await pdf.embedPng(qrDataUrl);
  page.drawImage(qrImage, { x: PAGE_WIDTH - MARGIN - 72, y: 42, width: 72, height: 72 });

  return pdf.save();
}
