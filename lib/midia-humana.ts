/**
 * Política de áudios e vídeos humanos (26/12/2026).
 *
 * Decisão de Anderson: áudio/vídeo entregue ao aluno — sobretudo em curso
 * vendido — não é 100% gerado por IA. Vale, nesta ordem:
 *   1. gravação humana própria (voz/imagem de Anderson);
 *   2. gravação humana de terceiro com licença que permite uso comercial
 *      dentro do curso (domínio público, CC0, CC BY ou licença de
 *      plataforma nomeada), com fonte/autor/licença registrados;
 *   3. link externo ou embed oficial de terceiro, com crédito, licença/
 *      termos e tarefa pedagógica registrados — sem baixar, copiar,
 *      reupar, redistribuir nem vender o arquivo de terceiro.
 *
 * Voz sintética (flite local, TTS do aparelho) só continua como:
 *   - molde interno de professor, nunca entregue ao aluno como aula; ou
 *   - leitura de acessibilidade acionada pelo próprio usuário sobre texto
 *     que ele já vê (palavra clicável, revisão da própria escrita).
 * Nunca como listening/vídeo de aula vendida.
 *
 * Caso concreto que originou a regra: os diálogos Ana/Carlos da
 * Gramática A2 (12 aulas, voz flite "kal" no Carlos) foram julgados
 * horríveis por Anderson em 26/12/2026, a partir da aula de id 28.
 * Conferido: Carlos aparece nas 12 aulas, sempre com a mesma voz
 * sintética — por isso o bloqueio cobre os 12 áudios e os 12 vídeos
 * (diagrama estático + mesmo áudio), não só a aula 28. Eles ficam
 * fora da visão do aluno até a gravação humana substituir os arquivos
 * nos mesmos objectPath; admin continua vendo para comparar/substituir.
 */

export type MediaOrigin =
  | "humano-proprio"
  | "humano-terceiro-licenciado"
  | "embed-terceiro"
  | "humano-terceiro-link-externo"
  | "sintetico-molde-interno"
  | "sintetico-acessibilidade"
  | "desconhecido";

export type MediaAudience = "aluno" | "professor-molde" | "publico";

/** Licenças que permitem uso comercial dentro de curso vendido. */
export const COMMERCIAL_MEDIA_LICENSES = [
  "own-work",
  "public-domain",
  "CC0-1.0",
  "PDM-1.0",
  // CC BY em qualquer versão: uso comercial com crédito visível.
  "CC-BY",
  // Licenças de plataforma nomeadas: uso comercial dentro de obra nova,
  // nunca vender/redistribuir o arquivo cru nem como banco de mídia.
  "Pexels License",
  "Pixabay Content License",
  "Mixkit Free License",
  "Coverr License",
] as const;

export function isCommercialMediaLicense(license: string | null | undefined): boolean {
  if (!license) return false;
  const value = license.trim();
  if (/^CC-BY-\d\.\d$/i.test(value)) return true;
  if (/^(public domain|domínio público|dominio publico)$/i.test(value)) return true;
  return (COMMERCIAL_MEDIA_LICENSES as readonly string[]).some(
    (allowed) => allowed.toLowerCase() === value.toLowerCase(),
  );
}

export type HumanMediaRecord = {
  origin: MediaOrigin;
  audience: MediaAudience;
  license: string;
  sourceUrl?: string | null;
  author?: string | null;
  checkedAt?: string | null;
  /** Crédito visível ao aluno (autor/canal/fonte). */
  credit?: string | null;
  /** URL da licença ou dos termos conferidos. */
  licenseUrl?: string | null;
  /** Tarefa pedagógica ligada ao material: por que ele entra na aula. */
  task?: string | null;
  /** Link externo/embed nunca vira arquivo nosso. */
  downloaded?: boolean;
  redistributed?: boolean;
};

/**
 * Valida um item de áudio/vídeo contra a política. Retorna a lista de
 * problemas; vazia = pode publicar para aquela audiência.
 */
export function validateHumanMediaRecord(record: HumanMediaRecord): string[] {
  const problems: string[] = [];
  const synthetic =
    record.origin === "sintetico-molde-interno" ||
    record.origin === "sintetico-acessibilidade";

  if (record.origin === "desconhecido") {
    problems.push("origem desconhecida: mídia sem origem verificável é bloqueada");
  }
  if (synthetic && record.audience !== "professor-molde") {
    problems.push(
      "áudio/vídeo sintético não é entregue ao aluno nem ao público; só molde interno de professor ou leitura de acessibilidade acionada pelo usuário",
    );
  }
  const externalLink =
    record.origin === "embed-terceiro" ||
    record.origin === "humano-terceiro-link-externo";

  // Arquivo incorporado ao curso vendido exige licença comercial.
  // Link externo/embed oficial não transfere o arquivo: vale pelos
  // termos da fonte, desde que crédito, licença/termos e tarefa estejam
  // registrados e nada seja baixado ou redistribuído.
  if (!externalLink && !isCommercialMediaLicense(record.license)) {
    problems.push(
      `licença "${record.license}" não permite uso comercial comprovado (NC/ND/BY-SA e licença inventada ficam fora)`,
    );
  }
  if (record.origin === "humano-terceiro-licenciado" || externalLink) {
    if (!record.author?.trim()) problems.push("terceiro exige autor/canal registrado");
    if (!record.sourceUrl?.trim()) {
      problems.push("terceiro exige URL da página oficial da obra");
    } else if (!/^https:\/\//i.test(record.sourceUrl.trim())) {
      problems.push("terceiro exige URL oficial em https");
    }
    if (!record.checkedAt?.trim()) problems.push("terceiro exige data de conferência da licença/termos");
  }
  if (externalLink) {
    if (!record.license?.trim()) problems.push("link externo exige licença ou termos registrados");
    if (!record.licenseUrl?.trim()) problems.push("link externo exige URL da licença ou dos termos");
    if (!record.credit?.trim()) problems.push("link externo exige crédito visível ao aluno");
    if (!record.task?.trim()) problems.push("link externo exige tarefa pedagógica registrada");
    if (record.downloaded) problems.push("link externo não pode ser baixado para o curso");
    if (record.redistributed) problems.push("link externo não pode ser redistribuído nem vendido como arquivo");
  }
  return problems;
}

/**
 * Caminhos do bucket course-media com voz sintética aguardando gravação
 * humana: Gramática A2, aulas 1–12, áudio e vídeo (Ana/Carlos, flite).
 * Imagem/ficha/gabarito não entram: são diagrama/texto próprio.
 */
const PENDING_HUMAN_REPLACEMENT =
  /(?:^|\/)gramatica-a2\/(?:audio|video)\/aula-(?:0[1-9]|1[0-2])\.(?:mp3|mp4)$/i;

/** IDs dos pilotos com voz sintética: molde de professor, nunca aluno. */
export const SYNTHETIC_PILOT_MEDIA_IDS = [
  "A1-AUD-1",
  "A1-AUD-2",
  "ESP-AUD-1",
  "ESP-AUD-2",
  "A1-VID-1",
  "ESP-VID-1",
] as const;

/**
 * True quando a referência (ref do banco, objectPath ou URL) aponta para
 * áudio/vídeo sintético que Anderson mandou tirar da visão do aluno até
 * existir gravação humana no lugar.
 */
export function isPendingHumanReplacement(value: string | null | undefined): boolean {
  if (!value) return false;
  let path = value.trim();
  try {
    if (/^https?:\/\//i.test(path)) path = new URL(path).pathname;
  } catch {
    return false;
  }
  path = decodeURIComponent(path).split(/[?#]/)[0];
  return PENDING_HUMAN_REPLACEMENT.test(path);
}

/**
 * Fontes humanas vendáveis aprovadas para expandir (conferidas em
 * 26/12/2026; a licença que vale é sempre a da página de cada arquivo,
 * registrada item a item antes de publicar).
 */
export const HUMAN_MEDIA_SOURCES = [
  {
    name: "Gravação própria de Anderson",
    license: "own-work",
    use: "Diálogos, listening e vídeo de aula: primeira opção sempre.",
    caution: "Segunda voz só com termo de cessão/consentimento assinado.",
  },
  {
    name: "VOA Learning English",
    license: "public-domain",
    use: "Áudio/vídeo/texto produzidos exclusivamente pela VOA: reimpressão educacional e comercial com crédito a learningenglish.voanews.com.",
    caution: "Foto/vídeo de agência (AP, Reuters etc.) NÃO é domínio público: excluir item a item.",
  },
  {
    name: "Mozilla Common Voice",
    license: "CC0-1.0",
    use: "Frases curtas lidas por voluntários, uso comercial permitido.",
    caution: "Não tentar identificar falantes; respeitar os termos de acesso do dataset; frase solta não substitui diálogo da aula.",
  },
  {
    name: "Wikimedia Commons / Openverse",
    license: "CC-BY",
    use: "Só arquivo a arquivo em domínio público, CC0 ou CC BY, com autor e crédito visível.",
    caution: "NC, ND e BY-SA fora; marca/pessoa retratada pode ter direito próprio.",
  },
  {
    name: "Freesound",
    license: "CC-BY",
    use: "Ambientes e efeitos humanos, só CC0 ou CC BY por arquivo.",
    caution: "CC BY-NC e Sampling+ fora de curso vendido; crédito com título, autor, URL e licença.",
  },
  {
    name: "Pexels / Pixabay / Mixkit / Coverr (Free)",
    license: "Pexels License",
    use: "B-roll humano dentro de vídeo novo do curso, com narração própria por cima.",
    caution: "Nunca vender/redistribuir o clipe cru, nunca como banco de mídia, sem endosso de pessoa/marca retratada; registrar autor/página/data.",
  },
  {
    name: "Link externo / embed oficial de terceiro",
    license: "termos da fonte",
    use: "Áudio/vídeo humano legal na página oficial, com crédito, licença/termos e tarefa pedagógica junto do link.",
    caution: "Sem baixar, copiar, reupar, redistribuir ou vender o arquivo; se a fonte cair ou mudar os termos, trocar o link.",
  },
  {
    name: "LibriVox / Project Gutenberg",
    license: "public-domain",
    use: "Leitura humana de obra em domínio público para reading/listening avançado.",
    caution: "Sem usar a marca Project Gutenberg no material vendido; conferir a gravação item a item.",
  },
] as const;
