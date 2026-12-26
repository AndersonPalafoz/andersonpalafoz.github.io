import { describe, expect, it } from "vitest";
import {
  MATERIAL_DOWNLOAD_TOKEN_TTL_MS,
  createMaterialDownloadToken,
  materialDownloadPath,
  verifyMaterialDownloadToken,
} from "./material-download-token";

// Fase 2B expandida: o token é a única barreira do proxy de download de
// material (a URL crua nunca aparece) e não tinha teste direto.
const AGORA = 1_700_000_000_000;

describe("token de download de material", () => {
  it("aceita token válido do mesmo material e devolve o usuário", () => {
    const token = createMaterialDownloadToken(42, 7, AGORA);
    expect(verifyMaterialDownloadToken(token, 42, AGORA + 1000)).toMatchObject({ materialId: 42, userId: 7 });
  });

  it("recusa token de outro material", () => {
    const token = createMaterialDownloadToken(42, 7, AGORA);
    expect(verifyMaterialDownloadToken(token, 43, AGORA)).toBeNull();
  });

  it("recusa token expirado (TTL de 5 minutos)", () => {
    const token = createMaterialDownloadToken(42, 7, AGORA);
    expect(verifyMaterialDownloadToken(token, 42, AGORA + MATERIAL_DOWNLOAD_TOKEN_TTL_MS - 1)).not.toBeNull();
    expect(verifyMaterialDownloadToken(token, 42, AGORA + MATERIAL_DOWNLOAD_TOKEN_TTL_MS + 1)).toBeNull();
  });

  it("recusa assinatura adulterada, payload trocado e formatos inválidos", () => {
    const token = createMaterialDownloadToken(42, 7, AGORA);
    const [payload, assinatura] = token.split(".");
    expect(verifyMaterialDownloadToken(`${payload}.${assinatura}x`, 42, AGORA)).toBeNull();
    const outroPayload = Buffer.from(JSON.stringify({ materialId: 42, userId: 99, expiresAt: AGORA + 60_000 }), "utf8").toString("base64url");
    expect(verifyMaterialDownloadToken(`${outroPayload}.${assinatura}`, 42, AGORA)).toBeNull();
    for (const invalido of [null, undefined, "", "sem-ponto", "a.b.c", ".assinatura", "payload."]) {
      expect(verifyMaterialDownloadToken(invalido, 42, AGORA), String(invalido)).toBeNull();
    }
  });

  it("escopo separa biblioteca e portal com o mesmo ID numérico", () => {
    const portal = createMaterialDownloadToken(42, 7, AGORA, "portal");
    expect(verifyMaterialDownloadToken(portal, 42, AGORA, "portal")).toMatchObject({ materialId: 42 });
    expect(verifyMaterialDownloadToken(portal, 42, AGORA)).toBeNull();
    const biblioteca = createMaterialDownloadToken(42, 7, AGORA);
    expect(verifyMaterialDownloadToken(biblioteca, 42, AGORA, "portal")).toBeNull();
  });

  it("caminho de download aponta para o proxy com token, sem URL crua", () => {
    const caminho = materialDownloadPath(42, 7);
    expect(caminho).toMatch(/^\/api\/materials\/42\/download\/file\?token=[\w-]+\.[\w-]+$/);
  });
});
