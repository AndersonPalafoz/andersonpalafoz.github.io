import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { loadOfficialHorizontalLogoBytes } from "@/lib/brand-assets-server";
import {
  CONTRACT_LEGAL_NOTICE,
  CONTRACT_VERSION,
  type ContractTemplate,
} from "@/lib/contracts";

const NAVY = rgb(0.043, 0.122, 0.227); // #0B1F3A
const RED = rgb(0.71, 0.07, 0.106); // #B5121B
const INK = rgb(0.08, 0.13, 0.24);
const MUTED = rgb(0.35, 0.35, 0.35);
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

export type ContractCopyData = {
  studentName: string;
  courseTitle: string;
  courseLevel?: string | null;
  modality?: string | null;
  enrolledAt: Date;
  status: string;
  priceReference: string;
  copyNumber: string;
};

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

class Writer {
  page: PDFPage;
  y = PAGE_H - MARGIN;
  pageNumber = 1;

  constructor(
    private doc: PDFDocument,
    private regular: PDFFont,
    private bold: PDFFont,
    private logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null,
    private footerLabel: string,
  ) {
    this.page = doc.addPage([PAGE_W, PAGE_H]);
    this.header();
  }

  private header() {
    if (this.logo) {
      const width = 170;
      const height = (this.logo.height / this.logo.width) * width;
      this.page.drawImage(this.logo, {
        x: MARGIN,
        y: PAGE_H - MARGIN - height + 18,
        width,
        height,
      });
      this.y = PAGE_H - MARGIN - height - 6;
    }
    this.page.drawRectangle({ x: MARGIN, y: this.y, width: CONTENT_W, height: 2.5, color: RED });
    this.y -= 22;
    this.footer();
  }

  private footer() {
    this.page.drawText(
      `Anderson Palafoz / Professor de Inglês — Salvador/BA · ${this.footerLabel} · ${CONTRACT_VERSION} · página ${this.pageNumber}`,
      { x: MARGIN, y: 34, size: 8, font: this.regular, color: MUTED },
    );
  }

  private ensure(space: number) {
    if (this.y - space < MARGIN + 24) {
      this.pageNumber += 1;
      this.page = this.doc.addPage([PAGE_W, PAGE_H]);
      this.y = PAGE_H - MARGIN;
      this.header();
    }
  }

  title(text: string) {
    for (const line of wrap(text, this.bold, 19, CONTENT_W)) {
      this.ensure(26);
      this.page.drawText(line, { x: MARGIN, y: this.y, size: 19, font: this.bold, color: NAVY });
      this.y -= 25;
    }
    this.y -= 4;
  }

  heading(text: string) {
    this.ensure(34);
    this.y -= 8;
    this.page.drawText(text, { x: MARGIN, y: this.y, size: 13, font: this.bold, color: NAVY });
    this.y -= 19;
  }

  paragraph(text: string, size = 11) {
    for (const line of wrap(text, this.regular, size, CONTENT_W)) {
      this.ensure(16);
      this.page.drawText(line, { x: MARGIN, y: this.y, size, font: this.regular, color: INK });
      this.y -= 15.5;
    }
    this.y -= 5;
  }

  field(label: string, value?: string) {
    this.ensure(30);
    const labelText = `${label}: `;
    this.page.drawText(labelText, { x: MARGIN, y: this.y, size: 11, font: this.bold, color: INK });
    const labelWidth = this.bold.widthOfTextAtSize(labelText, 11);
    if (value) {
      this.page.drawText(value, {
        x: MARGIN + labelWidth,
        y: this.y,
        size: 11,
        font: this.regular,
        color: INK,
      });
    } else {
      this.page.drawLine({
        start: { x: MARGIN + labelWidth, y: this.y - 2 },
        end: { x: PAGE_W - MARGIN, y: this.y - 2 },
        thickness: 0.7,
        color: MUTED,
      });
    }
    this.y -= 24;
  }

  signatures(studentLabel: string) {
    this.heading("Assinaturas");
    this.paragraph("Local e data: Salvador/BA, ____ de ____________________ de ________.");
    for (const label of [
      studentLabel,
      "Responsável legal (se o aluno for menor de 18 anos)",
      "Anderson Palafoz — Professor de Inglês",
      "Testemunha 1 (nome e CPF)",
      "Testemunha 2 (nome e CPF)",
    ]) {
      this.ensure(52);
      this.y -= 18;
      this.page.drawLine({
        start: { x: MARGIN, y: this.y },
        end: { x: MARGIN + 300, y: this.y },
        thickness: 0.8,
        color: INK,
      });
      this.y -= 15;
      this.page.drawText(label, { x: MARGIN, y: this.y, size: 10, font: this.regular, color: MUTED });
      this.y -= 12;
    }
  }
}

async function createWriter(doc: PDFDocument, footerLabel: string) {
  const [regular, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    logo = await doc.embedPng(await loadOfficialHorizontalLogoBytes());
  } catch {
    logo = null;
  }
  return new Writer(doc, regular, bold, logo, footerLabel);
}

export async function buildContractTemplatePdf(template: ContractTemplate): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Contrato — ${template.title} — Anderson Palafoz`);
  const writer = await createWriter(doc, "Modelo de contrato");
  writer.title(template.title);
  writer.paragraph(template.summary);
  writer.paragraph(`Preço de referência: ${template.priceReference}. O valor que vale é o confirmado na contratação e registrado na cópia individual do aluno.`);
  writer.heading("Partes e preenchimento");
  writer.field("Aluno(a) / contratante");
  writer.field("CPF do contratante");
  writer.field("E-mail");
  writer.field("WhatsApp");
  writer.field("Responsável legal (se menor de 18 anos)");
  writer.field("Curso / formato contratado");
  writer.field("Dias e horários combinados");
  writer.field("Valor final confirmado");
  writer.field("Condição especial concedida (sem código de cupom)");
  writer.heading("Cláusulas em linguagem clara");
  template.clauses.forEach((clause, index) => {
    writer.paragraph(`${index + 1}. ${clause}`);
  });
  writer.heading("Aceite");
  writer.paragraph(
    "Ao assinar ou aceitar eletronicamente, o contratante declara que leu este contrato, teve oportunidade de tirar dúvidas antes de confirmar e recebeu a sua cópia individual.",
  );
  writer.paragraph(CONTRACT_LEGAL_NOTICE, 9.5);
  writer.signatures("Aluno(a) / contratante");
  return doc.save();
}

export async function buildStudentContractCopyPdf(
  data: ContractCopyData,
  template: ContractTemplate,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Cópia individual do contrato — ${data.courseTitle} — Anderson Palafoz`);
  const writer = await createWriter(doc, `Cópia individual nº ${data.copyNumber}`);
  writer.title("Cópia individual do aluno");
  writer.paragraph(
    "Esta é a sua cópia do contrato: guarde este PDF. Ele resume o que foi contratado e traz as cláusulas em linguagem clara, com espaços para preenchimento e assinaturas.",
  );
  writer.heading("Identificação desta cópia");
  writer.field("Número da cópia / matrícula", data.copyNumber);
  writer.field("Aluno(a)", data.studentName);
  writer.field("Curso", data.courseTitle);
  if (data.courseLevel) writer.field("Nível", data.courseLevel);
  if (data.modality) writer.field("Modalidade", data.modality);
  writer.field(
    "Matrícula registrada em",
    data.enrolledAt.toLocaleDateString("pt-BR", { timeZone: "America/Bahia" }),
  );
  writer.field("Situação da matrícula", data.status);
  writer.field("Preço de referência do curso", data.priceReference);
  writer.paragraph(
    "Aceite original: esta cópia foi gerada a partir da matrícula registrada na plataforma. Se a sua contratação foi feita com condição especial (cupom/desconto), a condição concedida deve estar registrada abaixo, sem exposição de código; se estiver em branco, nenhuma condição especial consta nesta plataforma.",
  );
  writer.field("Condição especial concedida (sem código de cupom)");
  writer.field("Valor final confirmado na contratação");
  writer.field("Forma de pagamento e vencimento");
  writer.heading("Preenchimento do contratante");
  writer.field("Nome completo do contratante (quem assina e paga)");
  writer.field("CPF do contratante");
  writer.field("E-mail");
  writer.field("WhatsApp");
  writer.field("Responsável legal (se menor de 18 anos)");
  writer.heading(`Cláusulas — ${template.title}`);
  template.clauses.forEach((clause, index) => {
    writer.paragraph(`${index + 1}. ${clause}`);
  });
  writer.paragraph(CONTRACT_LEGAL_NOTICE, 9.5);
  writer.signatures("Aluno(a) / contratante");
  return doc.save();
}
