/**
 * Escape de texto para interpolação em HTML (módulo puro: client e server).
 *
 * Todo dado controlado por usuário (nome, e-mail, status, título) que entra
 * numa string HTML — `document.write`, e-mail, relatório imprimível —
 * precisa passar por aqui. Sem escape, um nome como
 * `<img src=x onerror=...>` vira XSS armazenado na origem do site quando
 * professor/admin abre o relatório (auditoria de segurança de 26/12/2026).
 */
export function escapeHtml(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return text.replace(/[&<>"']/g, (character) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character] ?? character,
  );
}
