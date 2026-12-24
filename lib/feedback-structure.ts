/**
 * Feedback de atividade com estrutura + link de revisão (Fase 3),
 * sem migração: o professor escreve no feedback existente as linhas
 *   Estrutura: Past simple — pergunta com did
 *   Revisar: /blog/past-simple-conte-sua-historia
 * e a tela do aluno mostra os campos separados, com link clicável.
 * Só links internos (começando com "/") viram link.
 */

export type StructuredFeedback = {
  text: string;
  structure: string | null;
  reviewHref: string | null;
};

export function parseStructuredFeedback(
  feedback: string | null | undefined,
): StructuredFeedback {
  const lines = (feedback ?? "").split(/\r?\n/);
  let structure: string | null = null;
  let reviewHref: string | null = null;
  const kept: string[] = [];
  for (const line of lines) {
    const structureMatch = line.match(/^\s*estrutura\s*:\s*(.+)$/i);
    const reviewMatch = line.match(/^\s*revisar\s*:\s*(\/\S*)\s*$/i);
    if (structureMatch && !structure) {
      structure = structureMatch[1].trim();
    } else if (reviewMatch && !reviewHref) {
      reviewHref = reviewMatch[1];
    } else {
      kept.push(line);
    }
  }
  return { text: kept.join("\n").trim(), structure, reviewHref };
}
