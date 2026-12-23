import { base64 as horizontalBase64 } from "@/lib/brand-data/logo-horizontal-v5";
import { base64 as principalBase64 } from "@/lib/brand-data/logo-principal-v5";

/**
 * Bytes das logos oficiais aprovadas. Ficam codificados em texto no repo e
 * são decodificados no servidor para certificado/documentos, sem depender de
 * fetch da própria URL pública nem de arquivo binário em public/.
 */
export async function loadOfficialPrincipalLogoBytes() {
  return new Uint8Array(Buffer.from(principalBase64, "base64"));
}

/** Logo horizontal oficial sem divisões, usada no certificado. */
export async function loadOfficialHorizontalLogoBytes() {
  return new Uint8Array(Buffer.from(horizontalBase64, "base64"));
}
