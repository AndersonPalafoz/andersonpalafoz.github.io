/**
 * Construtores do conteúdo das 12 aulas de Gramática Prática A2
 * (24/12/2026, pedido de Anderson: "Preencha").
 *
 * Fonte única: lib/gramatica-a2-conteudo.json (conteúdo original).
 * Estes construtores transformam o catálogo nos formatos que o site já
 * consome: lessons.content (+ pedagogia), activities (ESA declarado,
 * metadata.skill, listening/reading com gabarito só no servidor) e
 * materials (aluno x professor — gabarito nunca é material do aluno).
 *
 * Mídia: obra própria gerada por scripts/gerar-midia-gramatica-a2.py
 * (voz sintética local, diagramas e fichas originais). Os binários NÃO
 * vão ao repositório: ficam no bucket PRIVADO course-media do Supabase
 * Storage e o banco guarda só a referência supabase:course-media/...
 * (lib/course-media-storage.ts). Registro com bytes+sha256 dos 60 itens
 * em lib/gramatica-a2-registro-midia.json.
 */

export const GRAMATICA_A2_TAG_PREFIX = "gramatica-a2";

const COURSE_MEDIA_REF = "supabase:course-media/gramatica-a2";

export function lessonMediaPaths(lesson) {
  const base = String(lesson.order).padStart(2, "0");
  return {
    audioUrl: `${COURSE_MEDIA_REF}/audio/aula-${base}.mp3`,
    videoUrl: `${COURSE_MEDIA_REF}/video/aula-${base}.mp4`,
    imageUrl: `${COURSE_MEDIA_REF}/imagens/aula-${base}.png`,
    worksheetUrl: `${COURSE_MEDIA_REF}/materiais/aula-${base}-ficha-aluno.pdf`,
    // Gabarito no mesmo bucket privado, pasta gabaritos/: só sai pela rota
    // de download com token após checagem de acesso de professor/admin.
    // Nunca URL pública, nunca public/, nunca repositório.
    answerKeyUrl: `${COURSE_MEDIA_REF}/gabaritos/aula-${base}-gabarito-professor.pdf`,
  };
}

function pedagogyComment(lesson) {
  const pedagogy = {
    learningObjectives: lesson.objectives.slice(0, 6),
    evidenceOfLearning: lesson.evidence.slice(0, 6),
  };
  return `<!-- ap-lesson-pedagogy:${JSON.stringify(pedagogy)} -->`;
}

/** Corpo da aula no formato de blocos que a tela do aluno renderiza. */
export function buildLessonContent(lesson) {
  const dialogue = lesson.study.dialogue
    .map(([speaker, line]) => `${speaker}: ${line}`)
    .join("\n");
  const vocabulary = lesson.study.vocabulary
    .map(([word, translation]) => `${word} — ${translation}`)
    .join("\n");
  const examples = lesson.study.examples.map((example) => `• ${example}`).join("\n");
  const blocks = [
    `## Engage — Aquecimento\n\n${lesson.engage.prompt}\n\nPalavras para usar: ${lesson.engage.words.join(", ")}.`,
    `## Imagem da aula\n\nAbra o material "Imagem da aula" nos Materiais Complementares. ${lesson.image.task}\n\nDescrição da imagem: ${lesson.image.alt}`,
    `## Study — Estudo em contexto\n\n${lesson.study.explanation}`,
    `## Exemplos\n\n${examples}`,
    `## Diálogo da aula\n\nOuça o áudio da aula e acompanhe. A transcrição completa aparece depois que você responde às perguntas de listening.\n\n${dialogue.split("\n").slice(0, 2).join("\n")}\n...`,
    `## Vocabulário da aula\n\n${vocabulary}`,
    `## Activate — Uso real\n\nSpeaking: ${lesson.speaking.task}\n\nWriting: ${lesson.writing.prompt}`,
    `## Para revisar\n\nFicha do aluno em Materiais Complementares. Refaça a prática de gramática e grave o speaking de novo comparando com a primeira tentativa.`,
    pedagogyComment(lesson),
  ];
  return blocks.join("\n\n");
}

export function buildLessonFields(lesson) {
  const media = lessonMediaPaths(lesson);
  return {
    description: lesson.description,
    content: buildLessonContent(lesson),
    audioUrl: media.audioUrl,
    videoUrl: media.videoUrl,
    duration: 60,
    reflectionPrompt: lesson.reflection,
    // Evidência continua opcional (decisão de Anderson em 24/12/2026:
    // reflexão opcional; concluir não depende dela).
    evidenceConfig: { required: false, kinds: [] },
  };
}

function tag(lesson, kind) {
  return `${GRAMATICA_A2_TAG_PREFIX}-aula-${String(lesson.order).padStart(2, "0")}-${kind}`;
}

/**
 * Atividades da aula na ordem ESA. Gabarito de listening/reading fica no
 * metadata (servidor remove antes do aluno); gabarito da prática de
 * gramática NÃO entra aqui — só no material do professor.
 */
export function buildLessonActivities(lesson) {
  const transcript = lesson.study.dialogue
    .map(([speaker, line]) => `${speaker}: ${line}`)
    .join("\n");
  const ttsText = lesson.study.dialogue.map(([, line]) => line).join(" ");
  const grammarDescription = [
    "Escolha a alternativa certa em cada item. Confira depois com o professor ou na revisão da aula.",
    "",
    ...lesson.grammarPractice.map(
      (item, index) =>
        `${index + 1}. ${item.prompt}\n${item.options.map((option, i) => `${"abcd"[i]}) ${option}`).join("\n")}`,
    ),
  ].join("\n");

  return [
    {
      kind: "engage",
      type: "exercise",
      esaStage: "engage",
      title: `Aquecimento — ${lesson.titleSuggested.split(":")[0]}`,
      description: `${lesson.engage.prompt}\n\nPalavras para usar: ${lesson.engage.words.join(", ")}.`,
      metadata: { tag: tag(lesson, "engage"), skill: "vocabulary", order: 1, esaStage: "engage" },
    },
    {
      kind: "listening",
      type: "listening",
      esaStage: "study",
      title: `Listening — diálogo da aula ${lesson.order}`,
      description:
        "Ouça o diálogo da aula quantas vezes quiser e responda às perguntas. A transcrição aparece depois da correção.",
      metadata: {
        tag: tag(lesson, "listening"),
        skill: "listening",
        order: 2,
        esaStage: "study",
        listening: { transcript, ttsText, questions: lesson.listening.questions },
      },
    },
    {
      kind: "reading",
      type: "exercise",
      esaStage: "study",
      title: `Reading — texto da aula ${lesson.order}`,
      description: "Leia o texto curto e responda às perguntas de compreensão.",
      metadata: {
        tag: tag(lesson, "reading"),
        skill: "reading",
        order: 3,
        esaStage: "study",
        reading: {
          level: "A2",
          objective: `Entender o texto da aula usando: ${lesson.topic}.`,
          minutes: 5,
          preReadingWords: lesson.engage.words.slice(0, 3),
          text: lesson.reading.text,
          questions: lesson.reading.questions,
        },
      },
    },
    {
      kind: "grammar",
      type: "quiz",
      esaStage: "study",
      title: `Prática de gramática — aula ${lesson.order}`,
      description: grammarDescription,
      metadata: { tag: tag(lesson, "grammar"), skill: "grammar", order: 4, esaStage: "study" },
    },
    {
      kind: "speaking",
      type: "speaking",
      esaStage: "activate",
      title: `Speaking — uso real da aula ${lesson.order}`,
      description: `${lesson.speaking.task}\n\nComece assim: ${lesson.speaking.starters.join(" / ")}`,
      metadata: { tag: tag(lesson, "speaking"), skill: "speaking", order: 5, esaStage: "activate" },
    },
    {
      kind: "writing",
      type: "writing",
      esaStage: "activate",
      title: `Writing — ${lesson.writing.genre}`,
      description: lesson.writing.prompt,
      metadata: {
        tag: tag(lesson, "writing"),
        skill: "writing",
        order: 6,
        esaStage: "activate",
        writing: {
          genre: lesson.writing.genre,
          objective: lesson.writing.objective,
          minWords: lesson.writing.minWords,
          maxWords: lesson.writing.maxWords,
        },
      },
    },
  ];
}

/** Materiais: imagem útil + ficha do aluno + gabarito só do professor. */
export function buildLessonMaterials(lesson) {
  const media = lessonMediaPaths(lesson);
  return [
    {
      kind: "referencia",
      audience: "aluno",
      phase: "durante",
      title: `Imagem da aula ${lesson.order} — ${lesson.topic}`,
      description: `Por que esta imagem: ${lesson.image.why} Tarefa: ${lesson.image.task} Crédito: diagrama original do curso (obra própria).`,
      category: "Imagens de apoio",
      level: "A2",
      fileUrl: media.imageUrl,
      altText: lesson.image.alt,
      downloadable: true,
    },
    {
      kind: "worksheet",
      audience: "aluno",
      phase: "depois",
      title: `Ficha do aluno — aula ${lesson.order} (${lesson.topic})`,
      description:
        "Ficha de revisão da aula: vocabulário, exemplos, prática de gramática e tarefa de escrita. Sem gabarito.",
      category: "Worksheets",
      level: "A2",
      fileUrl: media.worksheetUrl,
      altText: `Ficha imprimível da aula ${lesson.order} de Gramática Prática A2.`,
      downloadable: true,
      printInClass: true,
    },
    {
      kind: "gabarito",
      audience: "professor",
      phase: "referencia",
      title: `Gabarito do professor — aula ${lesson.order} (${lesson.topic})`,
      description:
        "Gabarito comentado da prática de gramática, listening e reading. Material só do professor; nunca vai para o aluno.",
      category: "Gabaritos",
      level: "A2",
      fileUrl: media.answerKeyUrl,
      altText: `Gabarito comentado da aula ${lesson.order}, uso do professor.`,
      downloadable: true,
    },
  ];
}

/**
 * Classificação segura para completar aulas existentes (26/12/2026,
 * aprovação de Anderson: "Completar as 11 com o pacote novo").
 * - "missing": aula do catálogo ainda não existe no banco.
 * - "empty": existe, mas sem descrição/conteúdo/mídia.
 * - "shallow": existe com conteúdo raso/genérico, fora do pacote.
 * - "complete": campos do pacote + 6 atividades (tags) + 3 materiais.
 * Completar atualiza a MESMA linha (id/módulo/ordem intactos), então
 * matrículas e progresso por lessonId são preservados; nada é apagado.
 */
export function classifyGramaticaLesson(row, lesson, presentTags, presentMaterialTitles) {
  if (!row) return "missing";
  const fields = buildLessonFields(lesson);
  const fieldsOk =
    row.title === lesson.titleSuggested &&
    row.description === fields.description &&
    row.content === fields.content &&
    row.audioUrl === fields.audioUrl &&
    row.videoUrl === fields.videoUrl;
  const activitiesOk = buildLessonActivities(lesson).every((a) =>
    presentTags.has(a.metadata.tag),
  );
  const materialsOk = buildLessonMaterials(lesson).every((m) =>
    presentMaterialTitles.has(m.title),
  );
  if (fieldsOk && activitiesOk && materialsOk) return "complete";
  const isEmpty =
    !row.description?.trim() && !row.content?.trim() && !row.videoUrl && !row.audioUrl;
  return isEmpty ? "empty" : "shallow";
}
