import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contrato M1 (auditoria 24/12/2026): revisão de nota só do dono,
 * resposta só de professor da turma/oferta (ou admin), status em
 * allowlist e tetos de texto.
 */
const source = readFileSync(
  resolve(process.cwd(), "app/api/grades/review/route.ts"),
  "utf8",
);
const post = source.slice(
  source.indexOf("export async function POST"),
  source.indexOf("export async function PATCH"),
);
const patch = source.slice(source.indexOf("export async function PATCH"));

describe("M1 — revisão de nota", () => {
  it("POST só para nota do próprio aluno (externo ou oferta)", () => {
    expect(post).toContain("externalStudent?.userId === user.id");
    expect(post).toContain("offerStudent?.userId === user.id");
    expect(post).toContain("if (!grade || !isOwner)");
    expect(post).toContain('allowLimitedRequest("grade-review-user"');
    expect(source).toContain("MAX_REASON_LENGTH = 2_000");
    expect(post).toContain("readLimitedJsonObject");
  });

  it("PATCH exige vínculo com a turma/oferta da nota", () => {
    expect(patch).toContain("canManageExternalClass(teacherSession, grade.externalClassId)");
    expect(patch).toContain("canManageCourseOffer(teacherSession, grade.offerId)");
    expect(patch).toContain("Sem permissão nesta turma.");
    // A solicitação e a nota são carregadas antes de gravar.
    expect(patch.indexOf("gradeReviewRequests")).toBeLessThan(patch.indexOf(".update("));
  });

  it("PATCH valida status em allowlist e teto da resposta", () => {
    expect(source).toContain(
      'new Set(["pending", "reviewed", "accepted", "rejected"])',
    );
    expect(patch).toContain("REVIEW_STATUSES.has(status)");
    expect(source).toContain("MAX_RESPONSE_LENGTH = 5_000");
    expect(patch).toContain("readLimitedJsonObject");
    expect(patch).not.toContain("professorResponse || null");
  });
});
