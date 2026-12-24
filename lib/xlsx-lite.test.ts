import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync, zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { readXlsxRows, writeXlsx } from "./xlsx-lite";

describe("xlsx-lite (sem SheetJS/CDN)", () => {
  it("exporta XLSX válido e relê cabeçalho, texto, número e vazio", () => {
    const buffer = writeXlsx(
      ["aluno", "nota", "obs"],
      [
        ["Maria & João <teste>", 9.5, null],
        ["Ana", 7, "aprovada"],
      ],
      "notas",
    );
    // É um ZIP OOXML de verdade, não um CSV disfarçado.
    const entries = unzipSync(buffer);
    expect(Object.keys(entries)).toContain("xl/worksheets/sheet1.xml");
    expect(strFromU8(entries["xl/workbook.xml"])).toContain('name="notas"');

    expect(readXlsxRows(buffer)).toEqual([
      { aluno: "Maria & João <teste>", nota: 9.5, obs: "" },
      { aluno: "Ana", nota: 7, obs: "aprovada" },
    ]);
  });

  it("lê planilha estilo Excel com sharedStrings e booleanos", () => {
    const buffer = zipSync({
      "xl/workbook.xml": strToU8(
        `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      "xl/_rels/workbook.xml.rels": strToU8(
        `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
      ),
      "xl/sharedStrings.xml": strToU8(
        `<sst><si><t>nome</t></si><si><t>ativo</t></si><si><t>Beatriz</t></si></sst>`,
      ),
      "xl/worksheets/sheet1.xml": strToU8(
        `<worksheet><sheetData>` +
          `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>` +
          `<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="b"><v>1</v></c></row>` +
          `</sheetData></worksheet>`,
      ),
    });
    expect(readXlsxRows(buffer)).toEqual([{ nome: "Beatriz", ativo: true }]);
  });

  it("recusa .xls antigo e arquivo corrompido com erro claro", () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]);
    expect(() => readXlsxRows(ole)).toThrow(/\.xls antigo/);
    expect(() => readXlsxRows(new Uint8Array([1, 2, 3]))).toThrow(/inválido|corrompido/);
  });

  it("nenhum código importa o pacote xlsx nem o package.json aponta para CDN", () => {
    const pkg = readFileSync(join(process.cwd(), "package.json"), "utf8");
    expect(pkg).not.toContain("cdn.sheetjs.com");
    expect(pkg).not.toMatch(/"xlsx"\s*:/);
    for (const file of [
      "app/api/professor/student-records/route.ts",
      "app/professor/alunos/diretorio/page.tsx",
    ]) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(/from\s+["']xlsx["']|import\(["']xlsx["']\)/);
    }
  });
});
