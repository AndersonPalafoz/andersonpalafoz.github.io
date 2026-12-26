import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { loadOfficialHorizontalLogoBytes } from "@/lib/brand-assets-server";
import { generateCertificateQrDataUrl, getCertificateVerificationUrl } from "@/lib/certificate-qr";

/**
 * Modelo único de certificado do site.
 *
 * Sem variantes, fundos, instituições, composição, coordenadas ou
 * assinatura configuráveis. O cabeçalho usa a logo horizontal oficial já
 * existente no site (logo aprovada servida em /api/brand/logo-horizontal-v5.png); se a leitura dela falhar,
 * a marca textual (ANDERSON PALAFOZ / Professor de Inglês) entra como
 * fallback para nunca travar a emissão. Nenhuma logo nova é inventada. O PDF
 * usa somente dados reais do aluno e do curso concluído. Carga horária não
 * entra: a coluna histórica tem padrão de 40h e não permite distinguir
 * valor informado de padrão.
 */
export interface CertificatePdfInput {
  studentName: string;
  courseTitle: string;
  level?: string | null;
  issuedAt: Date;
  certificateCode: string;
}

const PAGE_WIDTH = 842; // A4 paisagem, em pontos
const PAGE_HEIGHT = 595;
const MARGIN = 72;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const RED = rgb(181 / 255, 18 / 255, 27 / 255); // #B5121B
// Navy da paleta aprovada (#0B1F3A); vermelho #B5121B acima.
const NAVY = rgb(11 / 255, 31 / 255, 58 / 255);
const INK = rgb(0.13, 0.15, 0.18);
const MUTED = rgb(0.36, 0.39, 0.43);
const LIGHT_LINE = rgb(0.86, 0.88, 0.91);
const FOOTER_BG = rgb(0.965, 0.972, 0.984);
const WHITE = rgb(1, 1, 1);

function requiredText(value: string, label: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) throw new Error(`${label} é obrigatório para emitir o certificado.`);
  return normalized;
}

function breakLongWord(font: PDFFont, word: string, size: number, maxWidth: number) {
  const parts: string[] = [];
  let current = "";
  for (const char of word) {
    const candidate = current + char;
    if (current && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      parts.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number) {
  const lines: string[] = [];
  let current = "";
  const pushCurrent = () => {
    if (current) lines.push(current);
    current = "";
  };

  for (const rawWord of text.split(/\s+/).filter(Boolean)) {
    const words =
      font.widthOfTextAtSize(rawWord, size) > maxWidth
        ? breakLongWord(font, rawWord, size, maxWidth)
        : [rawWord];
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
        current = candidate;
      } else {
        pushCurrent();
        current = word;
      }
    }
  }
  pushCurrent();
  return lines.length ? lines : [text];
}

/** Escolhe o maior tamanho que mantém o texto na zona reservada. */
function fitWrapped(
  font: PDFFont,
  text: string,
  preferredSize: number,
  minSize: number,
  maxWidth: number,
  maxLines: number,
) {
  for (let size = preferredSize; size >= minSize; size -= 1) {
    const lines = wrapText(font, text, size, maxWidth);
    if (lines.length <= maxLines) return { size, lines };
  }
  return { size: minSize, lines: wrapText(font, text, minSize, maxWidth).slice(0, maxLines) };
}

function fitSingleLine(font: PDFFont, text: string, preferredSize: number, minSize: number, maxWidth: number) {
  let size = preferredSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.5;
  return size;
}

function drawCentered(page: PDFPage, font: PDFFont, text: string, y: number, size: number, color = INK) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (PAGE_WIDTH - width) / 2, y, size, font, color });
  return width;
}

function drawLines(
  page: PDFPage,
  font: PDFFont,
  lines: string[],
  firstBaseline: number,
  size: number,
  lineHeight: number,
  color = INK,
) {
  lines.forEach((line, index) => {
    drawCentered(page, font, line, firstBaseline - index * lineHeight, size, color);
  });
  return firstBaseline - (lines.length - 1) * lineHeight;
}

function drawDiamond(page: PDFPage, cx: number, cy: number, radius: number, color = RED) {
  page.drawLine({ start: { x: cx, y: cy + radius }, end: { x: cx + radius, y: cy }, thickness: 1.4, color });
  page.drawLine({ start: { x: cx + radius, y: cy }, end: { x: cx, y: cy - radius }, thickness: 1.4, color });
  page.drawLine({ start: { x: cx, y: cy - radius }, end: { x: cx - radius, y: cy }, thickness: 1.4, color });
  page.drawLine({ start: { x: cx - radius, y: cy }, end: { x: cx, y: cy + radius }, thickness: 1.4, color });
}

export async function buildCertificatePdf(input: CertificatePdfInput) {
  const studentName = requiredText(input.studentName, "Nome do aluno");
  const courseTitle = requiredText(input.courseTitle, "Nome do curso");
  const certificateCode = requiredText(input.certificateCode, "Código do certificado");
  const level = input.level?.trim().replace(/\s+/g, " ") || null;
  if (!(input.issuedAt instanceof Date) || Number.isNaN(input.issuedAt.getTime())) {
    throw new Error("Data de emissão é obrigatória para emitir o certificado.");
  }

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificado de conclusão — ${courseTitle}`);
  pdf.setAuthor("Anderson Palafoz");
  pdf.setSubject(`Certificado de conclusão de ${studentName}`);
  pdf.setKeywords(["certificado", "conclusão", "inglês", certificateCode]);
  pdf.setCreator("Anderson Palafoz — Professor de Inglês");
  pdf.setProducer("Anderson Palafoz — Professor de Inglês");
  pdf.setLanguage("pt-BR");
  pdf.setCreationDate(input.issuedAt);
  pdf.setModificationDate(input.issuedAt);

  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const boldItalic = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);

  // Fundo branco, moldura dupla discreta e cantos no vermelho da marca.
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: WHITE });
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 12, width: PAGE_WIDTH, height: 12, color: RED });
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: 12, color: RED });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: PAGE_WIDTH - 60,
    height: PAGE_HEIGHT - 60,
    borderColor: NAVY,
    borderWidth: 1.1,
  });
  page.drawRectangle({
    x: 38,
    y: 38,
    width: PAGE_WIDTH - 76,
    height: PAGE_HEIGHT - 76,
    borderColor: LIGHT_LINE,
    borderWidth: 0.8,
  });
  for (const [x, y, dx, dy] of [
    [30, PAGE_HEIGHT - 30, 1, -1],
    [PAGE_WIDTH - 30, PAGE_HEIGHT - 30, -1, -1],
    [30, 30, 1, 1],
    [PAGE_WIDTH - 30, 30, -1, 1],
  ] as const) {
    page.drawLine({ start: { x, y }, end: { x: x + dx * 34, y }, thickness: 3, color: RED });
    page.drawLine({ start: { x, y }, end: { x, y: y + dy * 34 }, thickness: 3, color: RED });
  }

  // Cabeçalho: logo horizontal oficial existente, centrada. A imagem já traz
  // nome e título; sem ela, a marca em texto mantém o certificado emitível.
  let drewOfficialLogo = false;
  try {
    const officialLogo = await loadOfficialHorizontalLogoBytes();
    const logoImage = await pdf.embedPng(officialLogo);
    const logoHeight = 68;
    const logoWidth = logoHeight * (logoImage.width / logoImage.height);
    page.drawImage(logoImage, {
      x: (PAGE_WIDTH - logoWidth) / 2,
      y: 478,
      width: logoWidth,
      height: logoHeight,
    });
    drewOfficialLogo = true;
  } catch {
    drewOfficialLogo = false;
  }
  if (!drewOfficialLogo) {
    drawCentered(page, boldItalic, "ANDERSON PALAFOZ", 502, 19, RED);
    drawCentered(page, regular, "Professor de Inglês", 479, 14, MUTED);
  }
  page.drawLine({ start: { x: PAGE_WIDTH / 2 - 92, y: 462 }, end: { x: PAGE_WIDTH / 2 - 14, y: 462 }, thickness: 1, color: LIGHT_LINE });
  page.drawLine({ start: { x: PAGE_WIDTH / 2 + 14, y: 462 }, end: { x: PAGE_WIDTH / 2 + 92, y: 462 }, thickness: 1, color: LIGHT_LINE });
  drawDiamond(page, PAGE_WIDTH / 2, 462, 6);

  drawCentered(page, boldItalic, "CERTIFICADO DE CONCLUSÃO", 420, 31, INK);
  drawCentered(page, regular, "Certificamos que", 386, 16, MUTED);

  // Zonas fixas: nome e curso longos reduzem/quebram sem invadir o rodapé.
  const student = fitWrapped(bold, studentName, 30, 19, CONTENT_WIDTH, 2);
  const studentBaseline = drawLines(page, bold, student.lines, 350, student.size, student.size + 6);
  const widestName = Math.max(...student.lines.map(line => bold.widthOfTextAtSize(line, student.size)));
  const ruleHalf = Math.min(280, Math.max(150, widestName / 2 + 36));
  const ruleY = studentBaseline - 17;
  page.drawLine({
    start: { x: PAGE_WIDTH / 2 - ruleHalf, y: ruleY },
    end: { x: PAGE_WIDTH / 2 + ruleHalf, y: ruleY },
    thickness: 1.6,
    color: RED,
  });

  drawCentered(page, regular, "concluiu com êxito o curso", ruleY - 32, 16, MUTED);
  const course = fitWrapped(bold, courseTitle, 24, 16, CONTENT_WIDTH, 2);
  const courseBaseline = drawLines(page, bold, course.lines, ruleY - 64, course.size, course.size + 5, NAVY);

  let cursorY = courseBaseline - 36;
  if (level) {
    const label = `Nível ${level}`;
    const size = fitSingleLine(bold, label, 14, 11, CONTENT_WIDTH - 48);
    const width = bold.widthOfTextAtSize(label, size) + 36;
    page.drawRectangle({
      x: (PAGE_WIDTH - width) / 2,
      y: cursorY - 8,
      width,
      height: 28,
      color: WHITE,
      borderColor: RED,
      borderWidth: 1,
    });
    drawCentered(page, bold, label, cursorY, size, RED);
    cursorY -= 42;
  }

  const issuedAtText = input.issuedAt.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Bahia",
  });
  drawCentered(page, regular, `Emitido em ${issuedAtText}.`, Math.max(cursorY, 150), 13.5, MUTED);

  // Rodapé de validação: texto sempre cabe antes do QR.
  const footerX = 58;
  const footerY = 48;
  const footerWidth = PAGE_WIDTH - footerX * 2;
  page.drawRectangle({
    x: footerX,
    y: footerY,
    width: footerWidth,
    height: 82,
    color: FOOTER_BG,
    borderColor: LIGHT_LINE,
    borderWidth: 0.9,
  });
  const qrSize = 64;
  const qrX = footerX + footerWidth - qrSize - 12;
  const textMaxWidth = qrX - footerX - 28;
  const codeText = `Código de autenticidade: ${certificateCode}`;
  const verificationUrl = getCertificateVerificationUrl(certificateCode);
  page.drawText(codeText, {
    x: footerX + 16,
    y: footerY + 55,
    size: fitSingleLine(regular, codeText, 11.5, 9, textMaxWidth),
    font: regular,
    color: INK,
  });
  page.drawText(verificationUrl, {
    x: footerX + 16,
    y: footerY + 35,
    size: fitSingleLine(bold, verificationUrl, 11, 8.5, textMaxWidth),
    font: bold,
    color: RED,
  });
  const disclaimerText =
    "Certificado de conclusão de curso livre — não é certificação oficial de proficiência nem diploma do MEC.";
  page.drawText(disclaimerText, {
    x: footerX + 16,
    y: footerY + 16,
    size: fitSingleLine(italic, disclaimerText, 10.5, 8, textMaxWidth),
    font: italic,
    color: MUTED,
  });

  const qrDataUrl = await generateCertificateQrDataUrl(certificateCode, { width: 360, margin: 2 });
  const qrImage = await pdf.embedPng(qrDataUrl);
  page.drawRectangle({ x: qrX - 3, y: footerY + 6, width: qrSize + 6, height: qrSize + 6, color: WHITE });
  page.drawImage(qrImage, { x: qrX, y: footerY + 9, width: qrSize, height: qrSize });

  return pdf.save();
}
