import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const componentSource = readFileSync(new URL("./certificate-share-button.tsx", import.meta.url), "utf8");
const profileSource = readFileSync(new URL("./profile-learning-history-and-certificates.tsx", import.meta.url), "utf8");
const certificatesPageSource = readFileSync(new URL("../app/dashboard/certificados/page.tsx", import.meta.url), "utf8");
const gallerySource = readFileSync(new URL("./student-certificates-gallery.tsx", import.meta.url), "utf8");
const certificatesRouteSource = readFileSync(new URL("../app/api/user/certificates/route.ts", import.meta.url), "utf8");

 describe("compartilhamento de certificados no LinkedIn", () => {
  it("usa o endpoint oficial share-offsite com a URL do certificado codificada", () => {
    expect(componentSource).toContain("https://www.linkedin.com/sharing/share-offsite/?url=");
    expect(componentSource).toContain("encodeURIComponent(certificateUrl)");
    expect(componentSource).toContain("noopener noreferrer");
  });

  it("oferece feedback visual, nome acessível e integração nas duas áreas do aluno", () => {
    expect(componentSource).toContain("toast.success");
    expect(componentSource).toContain("aria-label");
    expect(profileSource).toContain("<CertificateShareButton");
    expect(certificatesPageSource).toContain("<StudentCertificatesGallery");
    expect(gallerySource).toContain("<CertificateShareButton");
  });

  it("lista apenas certificados do próprio usuário e não expõe o caminho privado do PDF", () => {
    expect(certificatesRouteSource).toContain("getServerSession");
    expect(certificatesRouteSource).toContain("getCertificates(user.id)");
    expect(certificatesRouteSource).toMatch(/downloadUrl:\s*\n\s*certificate\.signedPdfUrl\s*\|\|\s*certificate\.certificateUrl\s*\n\s*\?\s*`\/api\/certificates\/\$\{certificate\.id\}\/download`\s*\n\s*:\s*null/);
    expect(certificatesRouteSource).not.toContain("signedPdfUrl: certificate.signedPdfUrl,");
    expect(certificatesRouteSource).not.toContain("certificateTemplateId");
    expect(certificatesRouteSource).not.toContain("includeSiteBranding");
  });
});
