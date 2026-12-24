/**
 * Mídia licenciada dos pilotos — MOLDE NÃO APROVADO, só área do professor.
 *
 * Pacote de 24/12/2026 (`site-midia-direitos-20261224`): 12 itens own-work,
 * domínio público ou CC BY, cada um com fonte, autor, licença, URL quando
 * externa, data de conferência, modificações, nível, porquê pedagógico,
 * tarefa, alt e crédito visível. Nenhum NC, ND ou BY-SA.
 *
 * Arquivos de texto (SVG e trecho em domínio público) vivem em
 * `public/pilotos-midia/` junto do registro de direitos. Os 8 binários
 * (5 MP3, 2 MP4, 1 JPG) entraram em 24/12/2026 codificados em base64 em
 * `lib/pilotos-midia-binarios/` (o conector GitHub só envia texto UTF-8)
 * e só são servidos pela rota autenticada de professor
 * `/api/professor/pilotos-midia/<id>` — fora de `public/`, sem URL
 * pública e fora do payload do aluno até Anderson aprovar o molde.
 *
 * Voz sintética dos áudios é molde de estudo; voz humana de Anderson é
 * decisão dele. Nada aqui aprova conteúdo, libera ao aluno ou define preço.
 * Gabarito e transcrição não existem neste módulo nem no payload do aluno.
 */
import { validateMediaLicenseRecord } from "./pilotos-licoes-molde";

export type PilotMediaKind = "audio" | "video" | "imagem" | "texto";

export type PilotMediaItem = {
  id: string;
  kind: PilotMediaKind;
  pilot: "tradicional" | "esp" | "geral";
  level: string;
  fileName: string;
  /** URL pública (só texto/SVG em public/); binário do molde é null aqui. */
  publicPath: string | null;
  /** Rota autenticada de professor para binário do molde; null nos demais. */
  teacherPath: string | null;
  plannedPath: string;
  inRepo: boolean;
  bytes: number;
  sha256: string;
  source: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
  checkedAt: string;
  modifications: string;
  why: string;
  task: string;
  alt: string;
  visibleCredit: string;
};

export const PILOT_MEDIA_STATUS = "MOLDE_NAO_APROVADO" as const;

export const PILOT_MEDIA_ITEMS: PilotMediaItem[] = [
  {
    "id": "A1-AUD-1",
    "kind": "audio",
    "pilot": "tradicional",
    "level": "A1",
    "fileName": "a1-aud-1-apresentacao.mp3",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/A1-AUD-1",
    "plannedPath": "lib/pilotos-midia-binarios/a1-aud-1-apresentacao.ts",
    "inRepo": true,
    "bytes": 214039,
    "sha256": "8cb8db0f1f0d3c5e461096d7a69b68ac1373a7ce616088fb2ae59e2268967994",
    "source": "Roteiro original do piloto A1; voz sintética local flite/ffmpeg",
    "author": "Anderson Palafoz (roteiro do piloto)",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "Gerado localmente; MP3 mono 64 kbps; loudnorm",
    "why": "Listening gist–detalhe: sem áudio não há habilidade",
    "task": "Ouvir 2x; primeira vez? Nome/origem/ocupação; completar Nice to ___ you",
    "alt": "Áudio de Ana e Carlos se apresentando",
    "visibleCredit": "Áudio próprio do curso (voz sintética de estudo)"
  },
  {
    "id": "A1-AUD-2",
    "kind": "audio",
    "pilot": "tradicional",
    "level": "A1",
    "fileName": "a1-aud-2-palavras.mp3",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/A1-AUD-2",
    "plannedPath": "lib/pilotos-midia-binarios/a1-aud-2-palavras.ts",
    "inRepo": true,
    "bytes": 131492,
    "sha256": "3a1bf092a0d33e25a32983ddac8b1fde2e1ede03a269bccd2bd433f0526ea849",
    "source": "Roteiro original do piloto A1; flite local",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "MP3 mono 64 kbps",
    "why": "Shadowing palavra + frase",
    "task": "Ouvir, repetir, salvar a palavra com frase",
    "alt": "Seis palavras-alvo com frase",
    "visibleCredit": "Áudio próprio do curso"
  },
  {
    "id": "ESP-AUD-1",
    "kind": "audio",
    "pilot": "esp",
    "level": "A2-B1",
    "fileName": "esp-aud-1-entrevista.mp3",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/ESP-AUD-1",
    "plannedPath": "lib/pilotos-midia-binarios/esp-aud-1-entrevista.ts",
    "inRepo": true,
    "bytes": 295123,
    "sha256": "715f0204ca3280018f4858e0cb286bbd7b9d962265d52ebd19aa528c838cd4c5",
    "source": "Roteiro fictício original do piloto ESP; flite local",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "MP3 mono 64 kbps",
    "why": "Modelo de resposta de entrevista; gist/detalhe/passado",
    "task": "Experiência, ponto forte, exemplo, motivo, 2 verbos no passado",
    "alt": "Áudio de entrevista de emprego",
    "visibleCredit": "Áudio próprio do curso (voz sintética de estudo)"
  },
  {
    "id": "ESP-AUD-2",
    "kind": "audio",
    "pilot": "esp",
    "level": "A2-B1",
    "fileName": "esp-aud-2-palavras.mp3",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/ESP-AUD-2",
    "plannedPath": "lib/pilotos-midia-binarios/esp-aud-2-palavras.ts",
    "inRepo": true,
    "bytes": 160540,
    "sha256": "509b4f9187f2dbc16d9d89043950a9604928d497a9db7e17e980b89fd713c7c4",
    "source": "Roteiro original do piloto ESP; flite local",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "MP3 mono 64 kbps",
    "why": "Shadowing de vocabulário ESP",
    "task": "Ouvir, repetir, salvar com frase",
    "alt": "Seis palavras-alvo ESP com frase",
    "visibleCredit": "Áudio próprio do curso"
  },
  {
    "id": "AMB-1",
    "kind": "audio",
    "pilot": "geral",
    "level": "A1-B1",
    "fileName": "ambiente-sala-aula-20s.mp3",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/AMB-1",
    "plannedPath": "lib/pilotos-midia-binarios/ambiente-sala-aula-20s.ts",
    "inRepo": true,
    "bytes": 120599,
    "sha256": "fcacb579668ddd7b38301dd82e5382474c0b7d83383aa28ff1b2e83f0acc2ca9",
    "source": "Wikimedia Commons / PDSounds",
    "author": "rcrossley",
    "license": "Public domain",
    "licenseUrl": null,
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ambient_classroom_mono.ogg",
    "checkedAt": "2026-12-24",
    "modifications": "Recorte de 20s, mono 48 kbps, loudnorm",
    "why": "Prever o contexto de sala antes do listening; ruído real controlado",
    "task": "Ouvir 10s: onde estamos? Que sons você ouve? Diga 3 palavras em inglês",
    "alt": "Som ambiente de sala de aula",
    "visibleCredit": "Ambiente: rcrossley, domínio público, via Wikimedia Commons"
  },
  {
    "id": "A1-VID-1",
    "kind": "video",
    "pilot": "tradicional",
    "level": "A1",
    "fileName": "a1-video-apresentacao.mp4",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/A1-VID-1",
    "plannedPath": "lib/pilotos-midia-binarios/a1-video-apresentacao.ts",
    "inRepo": true,
    "bytes": 217875,
    "sha256": "9f6b86f3dbd9647fcabda1fe7f7c8adffd33cdd8a1310044712d95aa22aa0ca7",
    "source": "Diagrama e áudio próprios",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "640×360, 12 fps, H.264 CRF 28, AAC 64k, legenda de título",
    "why": "Ver o gesto de encontro + ouvir o modelo; prever Hello/Goodbye",
    "task": "Pausar aos 5s: Hello ou Goodbye? Depois assistir e repetir",
    "alt": "Vídeo curto de duas pessoas se cumprimentando, com áudio de apresentação",
    "visibleCredit": "Vídeo próprio do curso"
  },
  {
    "id": "ESP-VID-1",
    "kind": "video",
    "pilot": "esp",
    "level": "A2-B1",
    "fileName": "esp-video-entrevista.mp4",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/ESP-VID-1",
    "plannedPath": "lib/pilotos-midia-binarios/esp-video-entrevista.ts",
    "inRepo": true,
    "bytes": 364067,
    "sha256": "83ed2f5ead2f9b5ef55555a625dc6f691a11bfdc9592b15c65a2a8fe2bda8446",
    "source": "Foto CC BY 2.0 + áudio próprio",
    "author": "Alan Cleaver (foto); Anderson Palafoz (áudio)",
    "license": "CC BY 2.0 (foto) + own-work (audio)",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Job_interview.jpg",
    "checkedAt": "2026-12-24",
    "modifications": "Foto redimensionada para 720px; vídeo 640×360 12 fps; áudio próprio",
    "why": "O contexto visual da entrevista sustenta a tarefa ESP",
    "task": "Prever a primeira pergunta; ouvir a resposta modelo; anotar a estrutura",
    "alt": "Vídeo de entrevista de emprego com resposta modelo em áudio",
    "visibleCredit": "Foto: Alan Cleaver, CC BY 2.0; áudio próprio"
  },
  {
    "id": "A1-IMG-1",
    "kind": "imagem",
    "pilot": "tradicional",
    "level": "A1",
    "fileName": "a1-img-1-encontro.svg",
    "publicPath": "/pilotos-midia/a1-img-1-encontro.svg",
    "teacherPath": null,
    "plannedPath": "public/pilotos-midia/a1-img-1-encontro.svg",
    "inRepo": true,
    "bytes": 696,
    "sha256": "47bef93436c6ec314382961a9ee438873a6e0d193dde9396f2a5474a2d3f5f99",
    "source": "Diagrama próprio",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "SVG próprio na paleta da marca",
    "why": "Prever a linguagem do encontro; sem imagem não há previsão",
    "task": "Hello ou Goodbye? Escolha e diga a frase",
    "alt": "Duas pessoas se cumprimentando; balão diz Hello",
    "visibleCredit": "Diagrama próprio do curso"
  },
  {
    "id": "A1-IMG-2",
    "kind": "imagem",
    "pilot": "tradicional",
    "level": "A1",
    "fileName": "a1-img-2-palavras.svg",
    "publicPath": "/pilotos-midia/a1-img-2-palavras.svg",
    "teacherPath": null,
    "plannedPath": "public/pilotos-midia/a1-img-2-palavras.svg",
    "inRepo": true,
    "bytes": 1098,
    "sha256": "cb1be7e11dfb18f22d5d6018760060459aa5e318686b83de18f1ca04148765d0",
    "source": "Diagrama próprio",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "SVG próprio",
    "why": "Ligar palavra–significado por ícone",
    "task": "Ligar hello/name/from/teacher/student ao significado",
    "alt": "Cartões com ícones e palavras hello, name, from, teacher, student",
    "visibleCredit": "Diagrama próprio do curso"
  },
  {
    "id": "ESP-IMG-1",
    "kind": "imagem",
    "pilot": "esp",
    "level": "A2-B1",
    "fileName": "esp-img-1-job-interview-720.jpg",
    "publicPath": null,
    "teacherPath": "/api/professor/pilotos-midia/ESP-IMG-1",
    "plannedPath": "lib/pilotos-midia-binarios/esp-img-1-job-interview-720.ts",
    "inRepo": true,
    "bytes": 35589,
    "sha256": "33ee245e6a022082b9fc8be627ddbf5c4bbf5246c5f12cac0e347502a16546e1",
    "source": "Wikimedia Commons",
    "author": "Alan Cleaver from Whitehaven, United Kingdom",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Job_interview.jpg",
    "checkedAt": "2026-12-24",
    "modifications": "Redimensionada para 720px, recomprimida",
    "why": "A cena real carrega o contexto ESP da tarefa",
    "task": "Qual é a primeira pergunta da entrevista?",
    "alt": "Três pessoas adultas em mesa de entrevista, com pastas e papéis",
    "visibleCredit": "Foto: Alan Cleaver, CC BY 2.0, via Wikimedia Commons"
  },
  {
    "id": "ESP-IMG-2",
    "kind": "imagem",
    "pilot": "esp",
    "level": "A2-B1",
    "fileName": "esp-img-2-estrutura.svg",
    "publicPath": "/pilotos-midia/esp-img-2-estrutura.svg",
    "teacherPath": null,
    "plannedPath": "public/pilotos-midia/esp-img-2-estrutura.svg",
    "inRepo": true,
    "bytes": 1079,
    "sha256": "d77d80c9516be77a3321f31766b817af4038b17bbbf12d0554fe8554452242e4",
    "source": "Diagrama próprio",
    "author": "Anderson Palafoz",
    "license": "own-work",
    "licenseUrl": null,
    "sourceUrl": null,
    "checkedAt": "2026-12-24",
    "modifications": "SVG próprio",
    "why": "Estrutura visível durante o speaking",
    "task": "Seguir Present > Experience > Strength > Why here?",
    "alt": "Diagrama de quatro blocos da resposta de entrevista",
    "visibleCredit": "Diagrama próprio do curso"
  },
  {
    "id": "TXT-B1-1",
    "kind": "texto",
    "pilot": "geral",
    "level": "B1 (trecho autêntico, apoio de vocabulário)",
    "fileName": "alice-trecho-b1.txt",
    "publicPath": "/pilotos-midia/alice-trecho-b1.txt",
    "teacherPath": null,
    "plannedPath": "public/pilotos-midia/alice-trecho-b1.txt",
    "inRepo": true,
    "bytes": 1801,
    "sha256": "f3c611deb361731ae1f69bef2313529103451829975aec9dd1b296fa859e2bc5",
    "source": "Project Gutenberg eBook 19033",
    "author": "Lewis Carroll (1832-1898)",
    "license": "Public domain in the USA (obra); sem marca Project Gutenberg no trecho",
    "licenseUrl": null,
    "sourceUrl": "https://www.gutenberg.org/cache/epub/19033/pg19033.txt",
    "checkedAt": "2026-12-24",
    "modifications": "Trecho curto selecionado; perguntas próprias em textos/TAREFAS.md",
    "why": "Leitura autêntica: inferir tédio/curiosidade antes do coelho",
    "task": "Quem está com Alice? Por que o livro não interessa? O que ela vê?",
    "alt": "Trecho de Alice no País das Maravilhas, capítulo 1",
    "visibleCredit": "Lewis Carroll, domínio público, via Project Gutenberg"
  }
];

/** Vetos de licença do pacote inteiro (vazia = sem veto; aprovação segue de Anderson). */
export function pilotMediaLicenseVetoes(): Record<string, string[]> {
  const vetoes: Record<string, string[]> = {};
  for (const item of PILOT_MEDIA_ITEMS) {
    const errors = validateMediaLicenseRecord(
      {
        source: item.source,
        author: item.author,
        license: item.license,
        url: item.sourceUrl ?? undefined,
        checkedAt: item.checkedAt,
        why: item.why,
      },
      { adapted: true },
    );
    if (errors.length) vetoes[item.id] = errors;
  }
  return vetoes;
}

/**
 * Projeção segura para uma futura tela do aluno: só o que o aluno pode ver.
 * Sem gabarito, sem transcrição, sem resposta — esses campos nem existem no
 * registro. Só itens com URL pública entram: os 8 binários do molde ficam
 * fora (rota de professor) até Anderson aprovar conteúdo e liberação.
 */
export function pilotMediaStudentPayload() {
  return PILOT_MEDIA_ITEMS.filter((item) => item.inRepo && item.publicPath).map((item) => ({
    id: item.id,
    kind: item.kind,
    level: item.level,
    src: item.publicPath as string,
    alt: item.alt,
    caption: item.task,
    credit: item.visibleCredit,
    preload: "none" as const,
  }));
}

export const PILOT_MEDIA_KIND_LABELS: Record<PilotMediaKind, string> = {
  audio: "Áudio",
  video: "Vídeo",
  imagem: "Imagem",
  texto: "Texto",
};
