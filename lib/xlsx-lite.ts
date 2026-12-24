import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

/**
 * Leitor/escritor XLSX mínimo, sem dependência externa.
 *
 * Substitui o pacote `xlsx` (SheetJS), que só era distribuído por
 * tarball de CDN (cdn.sheetjs.com) no package.json — dependência de
 * instalação fora do registro, sem integrity no lockfile. O uso real
 * era estreito: exportar uma planilha de uma aba (cabeçalho + linhas)
 * e importar a primeira aba com cabeçalho na primeira linha.
 *
 * Escrita: OOXML com strings inline (abre em Excel/LibreOffice/
 * Google Sheets). Leitura: primeira aba, sharedStrings, inlineStr,
 * números, booleanos e valor em cache de fórmula. Formato antigo
 * .xls (binário OLE) não é suportado — erro claro em vez de leitura
 * silenciosamente errada.
 */

export type XlsxCell = string | number | boolean | null | undefined;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Caracteres de controle inválidos em XML 1.0 quebram a abertura.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
}

function columnName(index: number): string {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const rest = (n - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function cellXml(value: XlsxCell, ref: string): string {
  if (value === null || value === undefined || value === "") return `<c r="${ref}"/>`;
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<c r="${ref}"><v>${value}</v></c>`;
  }
  if (typeof value === "boolean") {
    return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
}

export function writeXlsx(
  headers: string[],
  rows: XlsxCell[][],
  sheetName = "Planilha",
): Uint8Array {
  const safeSheetName = escapeXml(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Planilha");
  const allRows = [headers as XlsxCell[], ...rows];
  const sheetRows = allRows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, colIndex) => cellXml(value, `${columnName(colIndex)}${rowIndex + 1}`))
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `</Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
        `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets><sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
        `</Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<sheetData>${sheetRows}</sheetData></worksheet>`,
    ),
  };
  return zipSync(files, { level: 6 });
}

function decodeXml(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Texto de todos os <t> dentro de um fragmento (shared string ou inlineStr). */
function textOf(fragment: string): string {
  const parts = [...fragment.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1]));
  return parts.join("");
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

/**
 * Lê a primeira aba como objetos usando a primeira linha como
 * cabeçalho (mesmo contrato do antigo sheet_to_json com defval "").
 */
export function readXlsxRows(data: ArrayBuffer | Uint8Array): Record<string, unknown>[] {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  // .xls antigo é OLE2 (D0 CF 11 E0), não ZIP: recusar com clareza.
  if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new Error("Formato .xls antigo não suportado. Salve como .xlsx ou CSV e tente novamente.");
  }

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new Error("Arquivo XLSX inválido ou corrompido.");
  }

  const sharedStrings: string[] = [];
  const sharedEntry = entries["xl/sharedStrings.xml"];
  if (sharedEntry) {
    const xml = strFromU8(sharedEntry);
    for (const match of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      sharedStrings.push(textOf(match[1]));
    }
  }

  // Primeira aba pelo workbook.xml (ordem das <sheet>), com fallback
  // para sheet1.xml — planilhas simples nem sempre trazem rels completas.
  let sheetPath = "xl/worksheets/sheet1.xml";
  const workbookEntry = entries["xl/workbook.xml"];
  const relsEntry = entries["xl/_rels/workbook.xml.rels"];
  if (workbookEntry && relsEntry) {
    const workbookXml = strFromU8(workbookEntry);
    const firstSheet = /<sheet[^>]*r:id="([^"]+)"/.exec(workbookXml)?.[1];
    if (firstSheet) {
      const relsXml = strFromU8(relsEntry);
      const rel = new RegExp(`<Relationship[^>]*Id="${firstSheet}"[^>]*Target="([^"]+)"`).exec(relsXml)
        ?? new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${firstSheet}"`).exec(relsXml);
      if (rel) {
        const target = rel[1].replace(/^\//, "");
        sheetPath = target.startsWith("xl/") ? target : `xl/${target}`;
      }
    }
  }

  const sheetEntry = entries[sheetPath] ?? entries["xl/worksheets/sheet1.xml"];
  if (!sheetEntry) throw new Error("Arquivo XLSX sem planilha legível.");
  const sheetXml = strFromU8(sheetEntry);

  const grid: unknown[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: unknown[] = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] ?? "";
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /t="([^"]+)"/.exec(attrs)?.[1];
      const index = ref ? columnIndex(ref) : row.length;
      while (row.length < index) row.push("");
      let value: unknown = "";
      if (type === "inlineStr") {
        value = textOf(inner);
      } else {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
        if (raw !== undefined) {
          if (type === "s") value = sharedStrings[Number(raw)] ?? "";
          else if (type === "b") value = raw === "1" || raw.toLowerCase() === "true";
          else if (type === "str" || type === "e") value = decodeXml(raw);
          else {
            const num = Number(raw);
            value = Number.isNaN(num) ? decodeXml(raw) : num;
          }
        }
      }
      row[index] = value;
    }
    grid.push(row);
  }

  if (grid.length === 0) return [];
  const headers = grid[0].map((header) => String(header ?? ""));
  return grid.slice(1)
    .filter((row) => row.some((value) => value !== "" && value !== undefined))
    .map((row) => {
      const record: Record<string, unknown> = {};
      headers.forEach((header, index) => {
        if (header) record[header] = row[index] ?? "";
      });
      return record;
    });
}
