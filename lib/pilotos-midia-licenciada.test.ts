import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PILOT_MEDIA_ITEMS,
  PILOT_MEDIA_STATUS,
  pilotMediaLicenseVetoes,
  pilotMediaStudentPayload,
} from "./pilotos-midia-licenciada";
import { validateMediaLicenseRecord } from "./pilotos-licoes-molde";
import { PILOT_MEDIA_FILES, parseSingleRange } from "./pilotos-midia-arquivos";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("mídia licenciada dos pilotos (molde não aprovado)", () => {
  it("12 itens registrados, sem NC/ND/BY-SA e sem veto de licença", () => {
    expect(PILOT_MEDIA_STATUS).toBe("MOLDE_NAO_APROVADO");
    expect(PILOT_MEDIA_ITEMS).toHaveLength(12);
    expect(new Set(PILOT_MEDIA_ITEMS.map((i) => i.id)).size).toBe(12);
    for (const item of PILOT_MEDIA_ITEMS) {
      expect(item.license).not.toMatch(/\bNC\b|\bND\b|BY-SA/i);
      expect(item.alt.trim()).not.toBe("");
      expect(item.visibleCredit.trim()).not.toBe("");
      expect(item.why.trim()).not.toBe("");
      expect(item.task.trim()).not.toBe("");
      expect(item.checkedAt).toBe("2026-12-24");
      expect(item.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
    expect(pilotMediaLicenseVetoes()).toEqual({});
  });

  it("own-work não exige URL externa; mídia externa exige", () => {
    const base = {
      source: "Roteiro próprio",
      author: "Anderson Palafoz",
      checkedAt: "2026-12-24",
      why: "listening do piloto",
    };
    expect(validateMediaLicenseRecord({ ...base, license: "own-work" })).toEqual([]);
    expect(validateMediaLicenseRecord({ ...base, license: "CC BY 2.0" })).toContain(
      "campo obrigatório vazio: url",
    );
  });

  it("arquivos de texto no repo conferem com bytes e sha256 do registro", () => {
    const publicItems = PILOT_MEDIA_ITEMS.filter((i) => i.publicPath);
    expect(publicItems.map((i) => i.id).sort()).toEqual(["A1-IMG-1", "A1-IMG-2", "ESP-IMG-2", "TXT-B1-1"]);
    for (const item of publicItems) {
      const path = join(process.cwd(), "public", "pilotos-midia", item.fileName);
      expect(existsSync(path)).toBe(true);
      const bytes = readFileSync(path);
      expect(bytes.length).toBe(item.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(item.sha256);
      expect(item.publicPath).toBe(`/pilotos-midia/${item.fileName}`);
      expect(item.teacherPath).toBeNull();
    }
    // Registro de direitos junto dos arquivos.
    const registry = JSON.parse(read("public/pilotos-midia/REGISTRO-MIDIA.json")) as unknown[];
    expect(registry).toHaveLength(12);
    expect(existsSync(join(process.cwd(), "public/pilotos-midia/REGISTRO-MIDIA.csv"))).toBe(true);
  });

  it("8 binários no repo em base64 conferem com bytes e sha256, só via rota de professor", async () => {
    const binaries = PILOT_MEDIA_ITEMS.filter((i) => i.teacherPath);
    expect(binaries.map((i) => i.id).sort()).toEqual(
      ["A1-AUD-1", "A1-AUD-2", "A1-VID-1", "AMB-1", "ESP-AUD-1", "ESP-AUD-2", "ESP-IMG-1", "ESP-VID-1"].sort(),
    );
    expect(PILOT_MEDIA_ITEMS.every((i) => i.inRepo)).toBe(true);
    for (const item of binaries) {
      expect(item.publicPath).toBeNull();
      expect(item.teacherPath).toBe(`/api/professor/pilotos-midia/${item.id}`);
      expect(item.plannedPath).toMatch(/^lib\/pilotos-midia-binarios\/.+\.ts$/);
      const file = PILOT_MEDIA_FILES[item.id];
      expect(file.fileName).toBe(item.fileName);
      const bytes = await file.load();
      expect(bytes.length).toBe(item.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(item.sha256);
    }
    // Rota exige professor/admin aprovado e não vaza para aluno/visitante.
    const route = read("app/api/professor/pilotos-midia/[id]/route.ts");
    expect(route).toContain("requireTeacherOrAdmin");
    expect(route).toContain("status: 403");
    expect(route).toContain('"Cache-Control": "private, max-age=3600"');
  }, 30_000);

  it("Range de faixa única para o player no celular", () => {
    expect(parseSingleRange(null, 1000)).toBeNull();
    expect(parseSingleRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseSingleRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseSingleRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseSingleRange("bytes=0-9999", 1000)).toEqual({ start: 0, end: 999 });
    expect(parseSingleRange("bytes=1000-", 1000)).toBe("invalid");
    expect(parseSingleRange("bytes=500-499", 1000)).toBe("invalid");
    expect(parseSingleRange("bytes=0-1,5-6", 1000)).toBeNull();
  });

  it("binários fora do payload do aluno até aprovação e liberação", () => {
    const payload = pilotMediaStudentPayload();
    expect(payload.map((i) => i.id).sort()).toEqual(["A1-IMG-1", "A1-IMG-2", "ESP-IMG-2", "TXT-B1-1"]);
    for (const entry of payload) {
      expect(entry.preload).toBe("none");
      expect(entry.alt.trim()).not.toBe("");
      expect(entry.credit.trim()).not.toBe("");
      expect(entry.src).not.toContain("/api/professor/");
    }
  });

  it("payload do aluno e módulo sem gabarito, transcrição, preço ou marca descartada", () => {
    const sources = [
      read("lib/pilotos-midia-licenciada.ts"),
      JSON.stringify(pilotMediaStudentPayload()),
    ].join("\n");
    expect(sources).not.toContain("answerKey");
    expect(sources).not.toMatch(/gabarito\s*[:=]/i);
    expect(sources).not.toMatch(/transcri(ção|cao)\s*[:=]/i);
    expect(sources).not.toMatch(/R\$\s?\d/);
    expect(sources).not.toContain("AndersonEdu");
  });

  it("página do professor: crédito/alt/preload e nenhum player quebrado", () => {
    const page = read("app/professor/pilotos/page.tsx");
    expect(page).toContain('id="midia-licenciada"');
    expect(page).toContain('preload="none"');
    expect(page).toContain("alt={item.alt}");
    expect(page).toContain("item.visibleCredit");
    expect(page).toContain("rota autenticada");
    expect(page).toContain("item.teacherPath ?? item.publicPath");
    expect(page).toContain("voz humana é decisão sua");
    expect(page).not.toMatch(/onClick|fetch\(/);
  });
});
