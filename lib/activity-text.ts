/**
 * Enunciado de atividade (quiz/prova) é HTML do editor de questões
 * (`app/admin/avaliacoes`), mas o quadro do aluno e a aula renderizam
 * texto puro — as tags apareciam escritas na tela ("<p>Choose...").
 * Aqui o HTML vira texto legível, com quebras de linha preservadas,
 * para as superfícies que não renderizam HTML formatado.
 */
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function activityDescriptionText(html: string | null | undefined): string {
  if (!html) return "";
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|li|h3|h4|blockquote|pre)\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "• ");
  const withoutTags = withBreaks.replace(/<[^>]*>/g, "");
  const decoded = withoutTags.replace(
    /&(?:amp|lt|gt|quot|apos|nbsp);|&#39;/g,
    (entity) => ENTITIES[entity] ?? entity,
  );
  return decoded
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, index, lines) => line.length > 0 || (index > 0 && lines[index - 1].length > 0))
    .join("\n")
    .trim();
}

const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  quiz: "Quiz",
  exercise: "Exercício",
  assignment: "Tarefa",
  speaking: "Speaking",
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
};

export function activityTypeLabel(type: string | null | undefined): string {
  if (!type) return "Atividade";
  return ACTIVITY_TYPE_LABELS[type] ?? "Atividade";
}
