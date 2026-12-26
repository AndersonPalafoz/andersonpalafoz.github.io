/**
 * Validação do alvo ao vincular conta/aluno externo a uma oferta ou turma
 * (auditoria de segurança de 26/12/2026, Lote 2).
 *
 * Antes bastava gerenciar a oferta para vincular `userId`/
 * `externalStudentId` arbitrários: dava para enumerar aluno externo de
 * outra turma (copiando nome/e-mail/nome social/matrícula para a própria
 * oferta) e expor a ficha agregada de uma conta qualquer. As regras aqui
 * são puras e compartilhadas pela rota da oferta, pela importação e pelo
 * provisionamento de acesso externo.
 */

export type LinkableAccount = {
  role: string | null | undefined;
  approvalStatus: string | null | undefined;
  deletedAt: Date | string | null | undefined;
};

/** Conta vinculável como aluno: papel aluno, aprovada e não excluída. */
export function isLinkableStudentAccount(
  account: LinkableAccount | null | undefined,
): boolean {
  return Boolean(
    account &&
      account.role === "user" &&
      account.approvalStatus === "approved" &&
      !account.deletedAt,
  );
}

/** Status aceitos numa matrícula de oferta (vocabulário da oferta). */
export const OFFER_STUDENT_STATUSES = [
  "active",
  "inactive",
  "completed",
  "cancelled",
] as const;
export type OfferStudentStatus = (typeof OFFER_STUDENT_STATUSES)[number];

/**
 * Normaliza o status informado para o vocabulário da oferta
 * (active|inactive|completed|cancelled). `null` = fora da allowlist:
 * quem chama rejeita em vez de gravar texto livre no banco.
 */
export function normalizeOfferStudentStatus(
  value: unknown,
): OfferStudentStatus | null {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (raw === "active" || raw === "ativo") return "active";
  if (raw === "inactive" || raw === "inativo" || raw === "paused" || raw === "pausado") {
    return "inactive";
  }
  if (raw === "completed" || raw === "concluido" || raw === "concluído") return "completed";
  if (raw === "cancelled" || raw === "canceled" || raw === "cancelado") return "cancelled";
  return null;
}

/** Status de aluno externo que podem receber acesso provisionado. */
export function canProvisionExternalAccess(status: string | null | undefined): boolean {
  return status === "active" || status === "completed";
}

function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Comparação de nome sem caixa/acentos/espaços duplicados. */
export function normalizePersonName(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * O nome/e-mail informados no vínculo conferem com os do alvo? Divergência
 * indica vínculo com a pessoa errada (ou tentativa de copiar dados de
 * outra ficha) e deve ser rejeitada. Campo não informado não diverge;
 * alvo sem o campo também não.
 */
export function linkIdentityMatches(input: {
  providedName?: string | null;
  providedEmail?: string | null;
  targetNames: Array<string | null | undefined>;
  targetEmail?: string | null;
}): boolean {
  const providedEmail = normalizeEmail(input.providedEmail);
  const targetEmail = normalizeEmail(input.targetEmail);
  if (providedEmail && targetEmail && providedEmail !== targetEmail) return false;

  const providedName = normalizePersonName(input.providedName);
  if (providedName) {
    const candidates = input.targetNames
      .map((name) => normalizePersonName(name))
      .filter(Boolean);
    if (candidates.length > 0 && !candidates.includes(providedName)) return false;
  }
  return true;
}

/**
 * Aluno externo pode entrar na oferta? Só se ele é da turma de origem da
 * oferta ou de uma turma que quem vincula também gerencia. Oferta sem
 * turma de origem não aceita aluno externo de turma alheia sem gestão.
 */
export function canLinkExternalStudentToOffer(input: {
  externalStudentClassId: number;
  offerSourceExternalClassId: number | null | undefined;
  managesExternalStudentClass: boolean;
}): boolean {
  if (
    typeof input.offerSourceExternalClassId === "number" &&
    input.offerSourceExternalClassId === input.externalStudentClassId
  ) {
    return true;
  }
  return input.managesExternalStudentClass;
}
