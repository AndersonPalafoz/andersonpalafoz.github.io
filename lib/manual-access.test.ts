import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  displayGrantReason,
  escapeIlikeTerm,
  isStripePurchaseGrant,
  MANUAL_ACCESS_REASON_MAX,
  manualAccessSource,
} from "./manual-access";

describe("cortesia × compra paga", () => {
  it("reconhece compra Stripe pelo motivo gravado no cumprimento", () => {
    expect(isStripePurchaseGrant("Compra via Stripe (sessão cs_test_123)")).toBe(true);
    expect(manualAccessSource("Compra via Stripe (sessão cs_test_123)")).toBe("compra");
  });

  it("motivo manual é cortesia", () => {
    expect(isStripePurchaseGrant("Bolsa de estudos")).toBe(false);
    expect(manualAccessSource("Cortesia institucional")).toBe("cortesia");
    expect(manualAccessSource(null)).toBe("cortesia");
  });

  it("histórico nunca expõe ID de sessão do Stripe", () => {
    expect(displayGrantReason("Compra via Stripe (sessão cs_live_secreta)")).toBe(
      "Compra paga via Stripe",
    );
    expect(displayGrantReason("Bolsa de estudos")).toBe("Bolsa de estudos");
  });
});

describe("busca e justificativa da liberação", () => {
  it("curinga digitado é texto literal, não amplia a busca", () => {
    expect(escapeIlikeTerm("100%_\\")).toBe("100\\%\\_\\\\");
    expect(escapeIlikeTerm("ana maria")).toBe("ana maria");
  });

  it("justificativa tem teto", () => {
    expect(MANUAL_ACCESS_REASON_MAX).toBe(500);
  });
});

describe("contrato da liberação de acesso", () => {
  const root = process.cwd();
  const postSource = readFileSync(
    join(root, "app/api/admin/manual-access/route.ts"),
    "utf8",
  );
  const deleteSource = readFileSync(
    join(root, "app/api/admin/manual-access/[id]/route.ts"),
    "utf8",
  );
  const pageSource = readFileSync(
    join(root, "app/admin/liberacao-acesso/page.tsx"),
    "utf8",
  );

  it("só superadministrador libera e revoga", () => {
    expect(postSource).toContain("requireSuperAdminUser");
    expect(deleteSource).toContain("requireSuperAdminUser");
  });

  it("compra paga não é revogada nesta tela", () => {
    expect(deleteSource).toContain("isStripePurchaseGrant(grant.reason)");
    expect(deleteSource).toContain("status: 409");
    expect(pageSource).toContain("Compra não se revoga aqui");
  });

  it("revogar cancela a matrícula da cortesia sem compra/oferta sustentando", () => {
    expect(deleteSource).toContain('status: "cancelled"');
    expect(deleteSource).toContain("accessKeptBy");
    expect(deleteSource).toContain("db.transaction");
  });

  it("liberar de novo responde 409 claro, sem vazar erro do banco", () => {
    expect(postSource).toContain("já tem esta cortesia liberada");
    expect(postSource).not.toContain("error.message");
    expect(deleteSource).not.toContain("error.message");
  });

  it("busca escapa curinga e justificativa tem teto no servidor", () => {
    expect(postSource).toContain("escapeIlikeTerm(userQuery)");
    expect(postSource).toContain("reason.length > MANUAL_ACCESS_REASON_MAX");
  });

  it("cortesia é permanente até revogar e a tela diz isso", () => {
    expect(pageSource).toContain("permanente até eu revogar");
    expect(postSource).toContain("permanent: true");
  });
});
