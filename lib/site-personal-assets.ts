/**
 * Slots pessoais do site: assinatura, foto definitiva e depoimentos.
 *
 * Estado em 24/12/2026 (decisões de Anderson):
 * - Assinatura: a imagem achada no Drive NÃO é dele e nenhuma versão
 *   apresentada foi aprovada. Ele enviará a assinatura depois.
 * - Foto: a foto pessoal atual (terno/gravata) fica como está no site e
 *   no Instagram. A foto definitiva do site será outra, escolhida no futuro.
 * - Depoimentos: só relatos reais, com autorização de quem escreveu.
 *   Nunca inventar, completar ou "melhorar" um depoimento.
 *
 * Por isso este módulo nasce DESLIGADO: assinatura e foto definitiva sem
 * arquivo (src null) e lista de depoimentos vazia. Nenhum componente deve
 * desenhar placeholder, assinatura de fonte cursiva, avatar genérico ou
 * depoimento de exemplo a partir daqui. Só renderiza o que estiver
 * aprovado explicitamente (status "approved" + data de aprovação).
 */

export type PersonalAssetStatus = "awaiting-owner" | "in-review" | "approved" | "revoked";

export interface PersonalAssetSlot {
  status: PersonalAssetStatus;
  /** Caminho/URL do arquivo aprovado. Null enquanto não houver aprovação. */
  src: string | null;
  /** Data (ISO) em que Anderson aprovou ESTE arquivo. Null sem aprovação. */
  approvedAt: string | null;
}

export const SIGNATURE_SLOT: PersonalAssetSlot = {
  status: "awaiting-owner",
  src: null,
  approvedAt: null,
};

export const DEFINITIVE_PHOTO_SLOT: PersonalAssetSlot = {
  status: "awaiting-owner",
  src: null,
  approvedAt: null,
};

/** Só desenha assinatura/foto definitiva com arquivo aprovado pelo dono. */
export function canRenderPersonalAsset(slot: PersonalAssetSlot): boolean {
  return slot.status === "approved" && Boolean(slot.src?.trim()) && Boolean(slot.approvedAt);
}

/* ------------------------------------------------------------------ */
/* Especificações de recebimento (validadas antes de qualquer uso)     */
/* ------------------------------------------------------------------ */

export const SIGNATURE_SPEC = {
  /** PNG com transparência real. JPEG nunca: fundo branco aparece no PDF. */
  mimeTypes: ["image/png"] as const,
  minWidth: 1200,
  minHeight: 300,
  maxBytes: 2 * 1024 * 1024,
  requiresAlpha: true,
} as const;

export const DEFINITIVE_PHOTO_SPEC = {
  mimeTypes: ["image/jpeg", "image/webp", "image/png"] as const,
  /** Hero atual usa proporção 4:5; 1600×2000 cobre telas grandes sem ampliar. */
  minWidth: 1600,
  minHeight: 2000,
  aspectRatio: 4 / 5,
  aspectTolerance: 0.06,
  maxBytes: 8 * 1024 * 1024,
} as const;

export interface UploadMeta {
  mimeType: string;
  width: number;
  height: number;
  bytes: number;
  /** True somente se o canal alfa existir E houver pixel transparente. */
  hasTransparency?: boolean;
}

export function validateSignatureUpload(meta: UploadMeta): string[] {
  const errors: string[] = [];
  if (!(SIGNATURE_SPEC.mimeTypes as readonly string[]).includes(meta.mimeType)) {
    errors.push("Assinatura precisa ser PNG com fundo transparente (não JPEG nem foto de papel sem recorte).");
  }
  if (!meta.hasTransparency) {
    errors.push("PNG sem transparência real: o fundo apareceria como retângulo no certificado.");
  }
  if (meta.width < SIGNATURE_SPEC.minWidth || meta.height < SIGNATURE_SPEC.minHeight) {
    errors.push(
      `Resolução baixa para impressão: mínimo ${SIGNATURE_SPEC.minWidth}×${SIGNATURE_SPEC.minHeight}px.`,
    );
  }
  if (meta.bytes > SIGNATURE_SPEC.maxBytes) {
    errors.push("Arquivo acima de 2 MB: recortar as margens vazias e reexportar o PNG.");
  }
  return errors;
}

export function validateDefinitivePhotoUpload(meta: UploadMeta): string[] {
  const errors: string[] = [];
  if (!(DEFINITIVE_PHOTO_SPEC.mimeTypes as readonly string[]).includes(meta.mimeType)) {
    errors.push("Foto definitiva precisa ser JPEG, WebP ou PNG.");
  }
  if (meta.width < DEFINITIVE_PHOTO_SPEC.minWidth || meta.height < DEFINITIVE_PHOTO_SPEC.minHeight) {
    errors.push(
      `Resolução baixa para o hero: mínimo ${DEFINITIVE_PHOTO_SPEC.minWidth}×${DEFINITIVE_PHOTO_SPEC.minHeight}px (a foto de perfil de rede social, ~240px, não serve como fonte).`,
    );
  }
  const ratio = meta.height > 0 ? meta.width / meta.height : 0;
  if (Math.abs(ratio - DEFINITIVE_PHOTO_SPEC.aspectRatio) > DEFINITIVE_PHOTO_SPEC.aspectTolerance) {
    errors.push("Proporção fora do 4:5 do hero: recortar antes, sem esticar a imagem.");
  }
  if (meta.bytes > DEFINITIVE_PHOTO_SPEC.maxBytes) {
    errors.push("Arquivo acima de 8 MB: exportar em qualidade alta sem passar do limite.");
  }
  return errors;
}

/* ------------------------------------------------------------------ */
/* Depoimentos: só reais, só com consentimento registrado              */
/* ------------------------------------------------------------------ */

export type TestimonialStatus = "pending-review" | "approved" | "revoked";
export type TestimonialChannel = "site" | "instagram" | "facebook" | "google-profile";

export interface TestimonialConsent {
  /** Data/hora (ISO) em que a pessoa autorizou. */
  grantedAt: string;
  /** Canais autorizados um a um; autorizar o site não autoriza rede social. */
  channels: TestimonialChannel[];
  /** Versão do texto de consentimento aceito (ver modelos/). */
  textVersion: string;
  /** Foto da pessoa é opt-in separado; padrão é NÃO publicar foto. */
  photoAuthorized: boolean;
  /** Obrigatório quando o autor é menor de idade. */
  guardianGrantedAt?: string | null;
}

export interface TestimonialRecord {
  id: string;
  /** Texto exato enviado pela pessoa. Correção só ortográfica e registrada. */
  quote: string;
  /** Nome como a pessoa autorizou exibir (pode ser só primeiro nome). */
  displayName: string;
  /** Contexto factual opcional autorizado (ex.: "aluna de conversação"). */
  context?: string | null;
  isMinor: boolean;
  status: TestimonialStatus;
  consent: TestimonialConsent | null;
  /** Data (ISO) em que Anderson aprovou publicar este relato. */
  approvedByOwnerAt?: string | null;
}

/**
 * Lista publicada. Vazia até existir relato real aprovado — a página
 * /depoimentos continua no estado honesto atual (sem relatos, noindex)
 * e nenhum depoimento de exemplo entra aqui, nem "temporário".
 */
export const PUBLISHED_TESTIMONIALS: readonly TestimonialRecord[] = [];

export function isPublishableTestimonial(
  record: TestimonialRecord,
  channel: TestimonialChannel = "site",
): boolean {
  if (record.status !== "approved" || !record.approvedByOwnerAt) return false;
  if (!record.quote.trim() || !record.displayName.trim()) return false;
  const consent = record.consent;
  if (!consent?.grantedAt || !consent.textVersion) return false;
  if (!consent.channels.includes(channel)) return false;
  if (record.isMinor && !consent.guardianGrantedAt) return false;
  return true;
}

export function publishableTestimonials(
  records: readonly TestimonialRecord[],
  channel: TestimonialChannel = "site",
): TestimonialRecord[] {
  return records.filter((record) => isPublishableTestimonial(record, channel));
}

/** Validação do formulário de coleta, antes de salvar qualquer relato. */
export interface TestimonialSubmission {
  quote: string;
  displayName: string;
  isMinor: boolean;
  consentAccepted: boolean;
  guardianConsentAccepted?: boolean;
  channels: TestimonialChannel[];
}

export function validateTestimonialSubmission(input: TestimonialSubmission): string[] {
  const errors: string[] = [];
  const quote = input.quote.trim();
  if (quote.length < 20) errors.push("Relato muito curto: peça a experiência com as palavras da pessoa.");
  if (quote.length > 600) errors.push("Relato acima de 600 caracteres: pedir uma versão mais curta à pessoa, sem reescrever por ela.");
  if (!input.displayName.trim()) errors.push("Informe o nome como a pessoa autoriza exibir.");
  if (!input.consentAccepted) errors.push("Sem o aceite do consentimento, o relato não pode ser guardado para publicação.");
  if (input.channels.length === 0) errors.push("Selecione ao menos um canal autorizado (site, Instagram etc.).");
  if (input.isMinor && !input.guardianConsentAccepted) {
    errors.push("Autor menor de idade exige autorização do responsável legal.");
  }
  return errors;
}
