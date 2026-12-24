/**
 * Contrato de imagem de aprendizagem (piloto iniciantes, 23/12/2026).
 *
 * Regra de Anderson: imagem de iniciante só entra se tiver um porquê
 * pedagógico verificável. Capa de vitrine identifica o material; não conta
 * como imagem que ensina. Este contrato é a trava: sem porquê, tarefa, alt,
 * fonte e licença verificáveis, a imagem não fica "pronta" — no máximo
 * rascunho/placeholder honesto, nunca com licença inventada.
 */

export const LEARNING_IMAGE_PURPOSES = [
  "reconhecer",
  "contrastar",
  "ordenar",
  "localizar",
  "inferir",
  "produzir",
  "lembrar",
  "navegar",
] as const;

export type LearningImagePurpose = (typeof LEARNING_IMAGE_PURPOSES)[number];

/** Licença de obra própria criada para o site: fonte é o arquivo no repo. */
export const OWN_WORK_LICENSE = "own-work" as const;

export type LearningImageStatus = "ready" | "placeholder";

export type LearningImage = {
  id: string;
  /** Superfície do piloto: "th" | "sobrevivencia" | "sessao-a1" (ou outra). */
  surface: string;
  level: string;
  /** Porquê pedagógico: trabalho nomeável que a imagem faz. */
  purpose: LearningImagePurpose;
  /** Porquê em frase: o que se perde se a imagem sair (teste da remoção). */
  why: string;
  learningObjective: string;
  /** O que o aluno faz olhando para a imagem. */
  taskPrompt: string;
  /** Legenda-tarefa visível (instrução/pergunta), texto real fora da imagem. */
  caption: string;
  alt: string;
  /** Descrição longa visível para diagrama/mapa: rótulos e passos. */
  longDescription: string;
  /** Caminho público do arquivo; null só em placeholder honesto. */
  src: string | null;
  /** Variante de zoom, carregada só ao tocar; null = usa o próprio src. */
  zoomSrc: string | null;
  width: number;
  height: number;
  credit: string;
  /** Fonte verificável: caminho no repo (obra própria) ou URL do arquivo. */
  sourceUrl: string;
  /**
   * "own-work" para diagrama/foto criado para o site; senão o identificador
   * da licença externa (ex.: "CC0-1.0", "CC-BY-4.0"). Null só em
   * placeholder — licença desconhecida nunca vira texto inventado.
   */
  license: string | null;
  licenseVersion: string | null;
  licenseUrl: string | null;
  modifications: string;
  /** Data da conferência de fonte/licença (AAAA-MM-DD). */
  checkedAt: string;
  status: LearningImageStatus;
  /** Decorativa = textura/logo/fundo sem informação: alt "" e sem tarefa. */
  decorative: boolean;
};

/**
 * Lista de PERMISSÃO de licença externa (não de bloqueio): só CC0, PDM
 * e CC BY com versão no identificador. CC BY-SA fica fora até Anderson
 * aprovar a obrigação share-alike; NC/ND e licença de plataforma
 * (Pixabay/Pexels/Unsplash/Mixkit/Coverr) não passam por este validador
 * — plataforma só entra com registro próprio e decisão dele.
 */
const ALLOWED_EXTERNAL_LICENSE = /^(CC0-1\.0|PDM-1\.0|CC-BY-\d\.\d)$/;

function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}

/**
 * Valida se a imagem pode ser publicada como pronta.
 * Retorna a lista de problemas; lista vazia = pronta.
 * Placeholder honesto sempre retorna problema de status: ele pode ser
 * exibido como rascunho sinalizado, nunca como imagem final.
 */
export function validateLearningImage(image: LearningImage): string[] {
  const problems: string[] = [];

  if (isBlank(image.id)) problems.push("id obrigatório");
  if (isBlank(image.surface)) problems.push("surface obrigatória");
  if (!LEARNING_IMAGE_PURPOSES.includes(image.purpose)) {
    problems.push(`purpose inválido: ${image.purpose}`);
  }
  if (isBlank(image.why)) problems.push("why (porquê) obrigatório");
  if (isBlank(image.learningObjective)) problems.push("learningObjective obrigatório");
  if (isBlank(image.taskPrompt)) problems.push("taskPrompt (tarefa) obrigatório");
  if (isBlank(image.caption)) problems.push("caption (legenda-tarefa) obrigatória");
  if (isBlank(image.longDescription)) problems.push("longDescription obrigatória");
  if (!(image.width > 0) || !(image.height > 0)) {
    problems.push("width/height obrigatórios para não empurrar o texto (A14)");
  }
  if (isBlank(image.credit)) problems.push("credit obrigatório");
  if (isBlank(image.sourceUrl)) problems.push("sourceUrl (fonte) obrigatória");
  if (isBlank(image.modifications)) problems.push("modifications obrigatório");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(image.checkedAt)) {
    problems.push("checkedAt obrigatório no formato AAAA-MM-DD");
  }

  if (image.decorative) {
    if (image.alt !== "") problems.push('imagem decorativa exige alt=""');
  } else if (isBlank(image.alt)) {
    problems.push("alt obrigatório para imagem de aprendizagem");
  }

  if (image.status === "placeholder") {
    problems.push("placeholder honesto: não publicar como imagem final");
    if (image.src !== null) problems.push("placeholder não pode apontar para arquivo");
    return problems;
  }

  if (isBlank(image.src)) problems.push("src obrigatório para imagem pronta");

  if (isBlank(image.license)) {
    problems.push("license obrigatória: sem licença verificável, vira placeholder");
  } else if (image.license === OWN_WORK_LICENSE) {
    if (!image.sourceUrl.startsWith("/")) {
      problems.push("obra própria exige sourceUrl como caminho do arquivo no site");
    }
  } else {
    const upper = image.license!.toUpperCase();
    if (!ALLOWED_EXTERNAL_LICENSE.test(upper)) {
      problems.push(
        `licença fora da lista permitida (CC0/PDM/CC BY): ${image.license}`,
      );
    }
    if (isBlank(image.licenseVersion)) problems.push("licenseVersion obrigatória");
    if (isBlank(image.licenseUrl) || !image.licenseUrl!.startsWith("https://")) {
      problems.push("licenseUrl https obrigatória para licença externa");
    }
    if (!image.sourceUrl.startsWith("https://")) {
      problems.push("sourceUrl https obrigatória para arquivo externo");
    }
  }

  return problems;
}

export function isLearningImageReady(image: LearningImage): boolean {
  return image.status === "ready" && validateLearningImage(image).length === 0;
}
