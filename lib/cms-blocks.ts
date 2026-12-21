/**
 * Registro único dos blocos editáveis no CMS.
 *
 * Só entra aqui bloco que alguma página pública realmente lê. O padrão é o
 * texto atual do site: sem registro publicado no banco, nada muda na tela.
 * Blog e materiais não passam por aqui — têm telas próprias no admin
 * (/admin/blog e /admin/materiais) e são lidos de `articles`/`materials`.
 */
export interface CmsBlockDefinition {
  pageKey: string;
  sectionKey: string;
  label: string;
  defaultContent: string;
  maxLength: number;
}

export const CMS_BLOCKS: readonly CmsBlockDefinition[] = [
  {
    pageKey: "home",
    sectionKey: "hero_eyebrow",
    label: "Home — linha acima do título principal",
    defaultContent: "Aulas de inglês com Anderson Palafoz",
    maxLength: 80,
  },
  {
    pageKey: "home",
    sectionKey: "hero_title",
    label: "Home — título principal",
    defaultContent: "Inglês com estrutura, conversa e acompanhamento de perto.",
    maxLength: 140,
  },
  {
    pageKey: "home",
    sectionKey: "hero_subtitle",
    label: "Home — texto abaixo do título principal",
    defaultContent:
      "Sou professor de inglês em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo, e acompanho cada aluno de perto.",
    maxLength: 320,
  },
] as const;

export function getCmsBlockDefinition(
  pageKey: unknown,
  sectionKey: unknown,
): CmsBlockDefinition | undefined {
  return CMS_BLOCKS.find(
    (block) => block.pageKey === pageKey && block.sectionKey === sectionKey,
  );
}

export function isCmsBlockAllowed(pageKey: unknown, sectionKey: unknown): boolean {
  return getCmsBlockDefinition(pageKey, sectionKey) !== undefined;
}
