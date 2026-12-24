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
    const inRepo = PILOT_MEDIA_ITEMS.filter((i) => i.inRepo);
    expect(inRepo.map((i) => i.id).sort()).toEqual(["A1-IMG-1", "A1-IMG-2", "ESP-IMG-2", "TXT-B1-1"]);
    for (const item of inRepo) {
      const path = join(process.cwd(), "public", "pilotos-midia", item.fileName);
      expect(existsSync(path)).toBe(true);
      const bytes = readFileSync(path);
      expect(bytes.length).toBe(item.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(item.sha256);
      expect(item.publicPath).toBe(`/pilotos-midia/${item.fileName}`);
    }
    // Registro de direitos junto dos arquivos.
    const registry = JSON.parse(read("public/pilotos-midia/REGISTRO-MIDIA.json")) as unknown[];
    expect(registry).toHaveLength(12);
    expect(existsSync(join(process.cwd(), "public/pilotos-midia/REGISTRO-MIDIA.csv"))).toBe(true);
  });

  it("binários aguardam upload: sem publicPath e fora do payload do aluno", () => {
    const pending = PILOT_MEDIA_ITEMS.filter((i) => !i.inRepo);
    expect(pending).toHaveLength(8);
    for (const item of pending) {
      expect(item.publicPath).toBeNull();
      expect(item.plannedPath).toBe(`public/pilotos-midia/${item.fileName}`);
    }
    const payload = pilotMediaStudentPayload();
    expect(payload.map((i) => i.id).sort()).toEqual(["A1-IMG-1", "A1-IMG-2", "ESP-IMG-2", "TXT-B1-1"]);
    for (const entry of payload) {
      expect(entry.preload).toBe("none");
      expect(entry.alt.trim()).not.toBe("");
      expect(entry.credit.trim()).not.toBe("");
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
    expect(page).toContain("aguardando upload binário");
    expect(page).toContain("voz humana é decisão sua");
    expect(page).not.toMatch(/onClick|fetch\(/);
  });
});
