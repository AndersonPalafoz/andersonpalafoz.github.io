import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createMaterialDownloadToken,
  verifyMaterialDownloadToken,
} from "./material-download-token";
import { isSessionVersionCurrent } from "./session-version";

function read(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

describe("P0 restante — token de download de material", () => {
  it("aceita token válido do mesmo material e recusa outro material/expirado/adulterado", () => {
    const now = 1_800_000_000_000;
    const token = createMaterialDownloadToken(7, 42, now);
    expect(verifyMaterialDownloadToken(token, 7, now + 60_000)?.userId).toBe(42);
    expect(verifyMaterialDownloadToken(token, 8, now + 60_000)).toBeNull();
    expect(verifyMaterialDownloadToken(token, 7, now + 6 * 60_000)).toBeNull();
    expect(verifyMaterialDownloadToken(`${token}x`, 7, now)).toBeNull();
    expect(verifyMaterialDownloadToken(null, 7, now)).toBeNull();
  });

  it("rota de download não devolve a URL crua", () => {
    const route = read("app/api/materials/[id]/download/route.ts");
    expect(route).toContain("materialDownloadPath");
    expect(route).not.toContain("fileUrl: material.fileUrl");
  });
});

describe("P0 restante — versão de sessão", () => {
  it("token legado sem versão adota a atual; versão antiga é recusada", () => {
    expect(isSessionVersionCurrent(undefined, 3)).toBe(true);
    expect(isSessionVersionCurrent(3, 3)).toBe(true);
    expect(isSessionVersionCurrent(2, 3)).toBe(false);
  });

  it("troca e reset de senha incrementam a versão", () => {
    expect(read("app/api/auth/change-password/route.ts")).toContain("bumpSessionVersion");
    expect(read("app/api/auth/change-password/route.ts")).toContain("currentPassword");
    expect(read("app/api/auth/forgot-password/route.ts")).toContain("bumpSessionVersion");
  });
});

describe("P0 restante — certificado forte e revogável", () => {
  it("código novo tem 128 bits e nenhum ID embutido", () => {
    const service = read("lib/certificate-service.ts");
    expect(service).toContain('crypto.randomBytes(16).toString("hex")');
    expect(service).not.toContain("AP-CERT-${courseId}-${userId}");
  });

  it("verificação pública tem limite e respeita revogação", () => {
    const verify = read("app/api/certificates/verify/[code]/route.ts");
    expect(verify).toContain("certificate-verify-ip");
    expect(verify).toContain("getCertificateRevocation");
  });

  it("página pública do QR e lote respeitam revogação, sem fail-open", () => {
    const page = read("app/verificar/[code]/page.tsx");
    expect(page).toContain("getCertificateRevocation");
    expect(page).toContain("Certificado Revogado");
    const batch = read("app/api/user/certificates/batch-download/route.ts");
    expect(batch).toContain("getRevokedCertificateIds");
    const revocation = read("lib/certificate-revocation.ts");
    expect(revocation).toContain("fail-closed");
    expect(revocation).not.toContain('console.error("Revogação de certificado indisponível:"');
  });
});

describe("P0 restante — superadmin no banco e reembolso", () => {
  it("migração adiciona super_admin e atribui à conta principal", () => {
    const migration = read("drizzle/migrations/0092_p0_restante_seguranca.sql");
    expect(migration).toContain("ADD VALUE IF NOT EXISTS 'super_admin'");
    expect(migration).toContain("SET \"role\" = 'super_admin'");
    expect(read("drizzle/schema.ts")).toContain('"super_admin"');
  });

  it("webhook trata reembolso integral e disputa sem apagar cortesia", () => {
    const webhook = read("app/api/stripe/webhook/route.ts");
    expect(webhook).toContain("charge.refunded");
    expect(webhook).toContain("charge.dispute.created");
    const refund = read("lib/stripe-refund.ts");
    expect(refund).toContain("Compra via Stripe (sessão ${sessionId})");
    expect(refund).toContain("fulfilledAt: null");
  });
});
