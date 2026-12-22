import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const exists = (path: string) => existsSync(resolve(process.cwd(), path));

describe("certificado único e automático", () => {
  it("remove gerador manual, modelos, assinaturas, prévia e laboratório", () => {
    for (const path of [
      "app/api/admin/certificate-templates/route.ts",
      "app/api/admin/certificates/issue/route.ts",
      "app/api/admin/certificates/preview/route.ts",
      "app/api/admin/certificates/export-bulk/route.ts",
      "components/admin-certificate-workflow.tsx",
      "components/certificate-standard-manager.tsx",
      "components/certificate-template-manager.tsx",
      "components/certificate-signature-manager.tsx",
      "components/certificate-laboratory-manager.tsx",
      "components/certificate-fabric-prototype.tsx",
      "components/certificate-konva-prototype.tsx",
      "components/certificate-grapes-prototype.tsx",
      "lib/certificate-composition.ts",
      "lib/certificate-pdf-generator.ts",
    ]) {
      expect(exists(path), path).toBe(false);
    }

    const packageJson = read("package.json");
    for (const dependency of ['"fabric"', '"konva"', '"react-konva"', '"jspdf"', '"@types/fabric"']) {
      expect(packageJson).not.toContain(dependency);
    }
  });

  it("admin e professor têm somente lista de leitura dos emitidos", () => {
    for (const page of ["app/admin/certificados/page.tsx", "app/professor/certificados/page.tsx"]) {
      const source = read(page);
      expect(source).toContain("<CertificateIssuedList");
      expect(source).toContain("automaticamente");
      expect(source).not.toContain("CertificateSignatureManager");
      expect(source).not.toContain("AdminCertificateWorkflow");
    }

    const list = read("components/certificate-issued-list.tsx");
    expect(list).toContain("Certificados emitidos");
    expect(list).toContain("somente para consulta e download");
    expect(list).not.toContain('method: "POST"');
    expect(list).not.toContain('method: "DELETE"');

    const api = read("app/api/admin/certificates/route.ts");
    expect(api).toContain("export async function GET");
    expect(api).not.toContain("export async function POST");
    expect(api).not.toContain("export async function DELETE");
    expect(api).toContain("canManageCourse");
  });

  it("emite na conclusão, reutiliza existente e não inventa nome ou carga", () => {
    const progress = read("app/api/lessons/[id]/progress/route.ts");
    const service = read("lib/certificate-service.ts");
    expect(progress).toContain("issueCertificateIfEligible");
    expect(service).toContain("getCertificateByUserCourse");
    expect(service).toContain("hasCourseProgressAccess");
    expect(service).toContain('completionSource');
    expect(service).toContain("workloadHours: null");
    expect(service).not.toContain('student?.name || "Aluno(a)"');
    expect(service).not.toContain("workloadHours || 40");
    expect(service).not.toContain("templateId");
    expect(service).not.toContain("includeSiteBranding");
  });

  it("preserva download protegido de certificados antigos", () => {
    const download = read("app/api/certificates/[id]/download/route.ts");
    expect(download).toContain("certificate.signedPdfUrl || certificate.certificateUrl");
    expect(download).toContain("createSignedCertificateUrl");
    expect(download).toContain("createSignedCertificatePdfUrl");

    const batch = read("app/api/user/certificates/batch-download/route.ts");
    expect(batch).toContain("Preserva exatamente o PDF já emitido");
    expect(batch).toContain("createSignedCertificatePdfUrl");
    expect(batch).not.toContain("workloadHours || 40");
  });
});
