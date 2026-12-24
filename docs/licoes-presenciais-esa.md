# Lições presenciais — 4 habilidades integradas em ESA (critério)

Critério de Anderson (23/12/2026): lição presencial tem as quatro
habilidades — **listening, speaking, reading e writing** — integradas
na estrutura **ESA (Engage → Study → Activate)**, com materiais e
exercícios de aluno/professor e visual útil (imagem com porquê
pedagógico, nunca decorativa). Grammar e vocabulary entram como apoio
dentro do Study, sem substituir nenhuma das quatro.

## Como cada habilidade entra na lição

| Habilidade | Engage | Study (guiado) | Activate (uso real) | Feedback |
|---|---|---|---|---|
| Listening | Prever pela imagem/título | Ouvir com tarefa: gist → detalhe; repetir/velocidade | Responder falando/escrevendo o que entendeu | Imediato com explicação; transcrição só após responder |
| Speaking | Pergunta pessoal curta | Repetir/shadowing da frase-alvo, diálogo com lacuna | Gravar no site ou falar em dupla | Professor: nota opcional + comentário; regravar versionado |
| Reading | Prever pelo título/imagem | Texto curto por nível, palavras pré-ensinadas, palavra clicável | Perguntas gist/detalhe/inferência + opinião curta | Imediato; gabarito após responder |
| Writing | Modelo curto visível | Completar/ordenar frases, banco de frases | Texto curto com contador/autosave | Professor com rubrica curta; reescrita versionada |

Materiais da mesma fonte, sem divergir: aluno digital (sem gabarito),
aluno imprimível, professor digital (roteiro + gabarito separado) e
professor imprimível. Gabarito nunca em API/tela/PDF do aluno. Visual:
imagem só com trabalho nomeável e ficha de licença registrada
(`docs/midia-registro.md`, contrato `lib/learning-image.ts`); fonte
≥16px, toque ≥44px, A14 primeiro, claro/escuro.

## O que já está atendido (fases 0–3 + imagens, neste lote)

- **Speaking (fases 0–1):** gravação na tela da aula
  (`components/audio-recorder.tsx`, tentativas e prévia do professor).
- **Listening (fases 0–1):** player com tarefa
  (`components/listening-player.tsx`, `lib/listening-task.ts`).
- **Reading (fases 2–3):** player de leitura com perguntas
  (`components/reading-player.tsx`, `lib/reading.ts`), palavra
  clicável com tradução/IPA/áudio e salvar vocabulário
  (`components/word-lookup.tsx`, `components/vocabulary-flashcards.tsx`).
- **Grammar de apoio (fases 2–3):** drill com feedback item a item
  (`components/grammar-drill.tsx`).
- **Visual útil:** piloto `LearningImage` (`components/learning-image.tsx`, 11 diagramas próprios com
  porquê/tarefa/alt/fonte/licença) e mídia licenciada só com registro
  completo (Openverse CC0/PDM/CC BY com página+licença+data; Pixabay
  só candidata de revisão atrás de gate).

## O que continua gate (fases 4–6 — não furar)

- **Writing completo (fase 4):** editor, autosave, versões, fila do
  professor e rubrica dependem de migração nova (tabela de tentativas)
  — gate separado: branch Neon → migração → conferir → publicar →
  reteste logado. Neste lote, writing NÃO é dado como pronto.
- **ESA estrutural (fase 5):** `esaStage` em atividades/lições, mapa
  ESA na tela da aula, checklist de lacunas e evidência de conclusão
  configurável dependem da mesma migração e de decisão de Anderson
  sobre evidência/reflexão obrigatórias (impacto em certificado).
  Até lá, ESA é critério de desenho da lição (este documento), não
  estrutura de dados publicada.
- **Pilotos preenchidos e fase 6:** conteúdo das primeiras lições
  (tradicional/ESP) é de Anderson — molde vazio, nada inventado;
  cadastros externos (analytics, captcha, e-mail, agenda) seguem
  desligados até decisão dele. Tudo grátis, sem cartão.

Regra de leitura deste critério: lição presencial só é considerada
completa quando as quatro habilidades aparecem integradas em
Engage/Study/Activate com material/exercício e visual útil — e, até a
fase 4 sair do gate, o writing da lição é conduzido pelo professor
(papel/dupla) sem prometer editor/correção no site.
