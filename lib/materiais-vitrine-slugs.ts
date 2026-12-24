/**
 * Slugs das páginas próprias da vitrine (/materiais/vitrine/[slug]).
 * Lista separada para o sitemap (route handler) não importar o componente
 * da vitrine e suas ilhas cliente; a paridade com MATERIAIS_VITRINE é
 * garantida por teste (app/auditoria-publico-a11y-a14.test.ts).
 */
export const MATERIAIS_VITRINE_SLUGS = [
  "guia-de-sobrevivencia-em-ingles",
  "50-frases-para-o-dia-a-dia",
  "workbook-present-simple",
  "entrevistas",
  "ingles-no-trabalho-mensagens-e-emails",
  "workbook-past-simple",
  "guia-de-pronuncia-do-th",
  "guia-tempos-verbais-passado",
  "guia-verbos-modais",
  "guia-sintaxe-avancada-e-subjuntivo",
] as const;
