/**
 * IDs de curso/aula nas rotas são numéricos (não há slug no banco).
 * Slug ou texto qualquer ("ingles-a1", "gramatica-a1") retorna null para a
 * página responder "não encontrada" sem consultar o banco com NaN
 * (Postgres 22P02) nem inventar curso/aula correspondente.
 */
export function parseNumericRouteId(value: string | null | undefined): number | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!/^\d+$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
