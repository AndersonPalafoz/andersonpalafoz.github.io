/**
 * Escapa uma célula de CSV (módulo puro: seguro em client e server).
 *
 * - Número (finito) continua número: sai sem aspas e sem prefixo, inclusive
 *   negativo — quem chama decide o tipo; texto "-5" é tratado como texto.
 * - Texto sempre entre aspas, com aspas internas duplicadas (""), o que
 *   também neutraliza delimitadores (, ;) e quebras de linha.
 * - Anti-fórmula (CSV injection): se, depois de espaços iniciais, o texto
 *   começa com =, +, -, @, tab ou CR, prefixa um apóstrofo para a planilha
 *   tratar a célula como texto, nunca como fórmula/comando.
 * - null/undefined viram célula de texto vazia ("").
 */
export function escapeCsvCell(value: unknown): string {
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : '""';
  }
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^ *[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
