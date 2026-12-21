import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// A exportação de relatório (CSV/Excel/PDF) vivia só no código
// inalcançável da antiga página e saiu com ele. O contexto acadêmico
// vivo (offerId/courseOfferStudentId) é o da API de turmas externas.
describe("contexto acadêmico de turmas externas (API)", () => {
  const route = fs.readFileSync(path.join(process.cwd(), "app/api/professor/external-classes/route.ts"), "utf8");
  const root = fs.readFileSync(path.join(process.cwd(), "app/professor/turmas-externas/page.tsx"), "utf8");

  it("valida offerId contra a turma legada de origem", () => {
    expect(route).toContain("requestedOfferId");
    expect(route).toContain("sourceExternalClassId");
    expect(route).toContain("A oferta e a turma informadas não correspondem.");
  });

  it("persiste offerId e courseOfferStudentId nos lançamentos", () => {
    expect(route).toContain("offerId: resolvedOfferId");
    expect(route).toContain("courseOfferStudentId");
  });

  it("não promete exportação inexistente na entrada canônica", () => {
    expect(root).not.toContain("exportAcademicCsv");
    expect(root).toContain("ExternalClassesManager");
  });
});
