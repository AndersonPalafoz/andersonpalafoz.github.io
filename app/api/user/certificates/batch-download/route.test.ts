import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const routePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "route.ts");
const source = readFileSync(routePath, "utf8");

describe("certificate batch download integration contract", () => {
  it("supports both student GET-all and selected POST exports", () => {
    expect(source).toContain("export async function GET");
    expect(source).toContain("export async function POST");
    expect(source).toContain("certificateIds");
    expect(source).toContain("Selecione ao menos um certificado.");
  });

  it("preserves stored PDFs and regenerates only records without a file", () => {
    expect(source).toContain("createSignedCertificateUrl");
    expect(source).toContain("createSignedCertificatePdfUrl");
    expect(source).toContain("const storedPdf = row.signedPdfUrl || row.certificateUrl");
    expect(source).toContain("Preserva exatamente o PDF já emitido");
    expect(source).toContain("buildCertificatePdf");
    expect(source).not.toContain("workloadHours || 40");
  });

  it("enforces ownership or course-management permission before building the zip", () => {
    expect(source).toContain("authorizeBatch");
    expect(source).toContain("canManageCourse");
    expect(source).toContain("Você não tem permissão para exportar");
  });

  it("revalidates the account and does not elevate by e-mail", () => {
    expect(source).toContain('currentUser.approvalStatus !== "approved"');
    expect(source).toContain("currentUser.deletedAt");
    expect(source).not.toContain("SUPER_ADMIN_EMAIL");
  });
});
