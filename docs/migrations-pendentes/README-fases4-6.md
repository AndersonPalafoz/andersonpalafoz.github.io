# Fases 4–6 — gates antes de publicar (23/12/2026)

Patch implementado em cópia isolada da `main`. **Nada publicado, nada
mergeado, nenhuma migração aplicada em produção.**

## Ordem obrigatória

1. Numeração reconciliada em 24/12/2026: 0094 (fundação/sessões) e 0095
   (score nullable, já aplicada em produção) estão na main pós-PR #185/#186;
   writing/ESA é a **0096** deste diretório, ainda NÃO aplicada. Se outra
   migração entrar antes dela, renumerar de novo.
2. Branch Neon: aplicar `0096_fases4_6_writing_esa.sql` (a linha do
   `ALTER TYPE` primeiro/separada se o executor usar transação única),
   rodar as conferências comentadas no fim do arquivo.
3. Só então aplicar em produção, publicar o código e retestar logado
   (aluno + professor) no Galaxy A14 e no PC, claro/escuro.
4. Rollback: reverter o deploy primeiro; colunas/tabela novas são aditivas
   e podem ficar sem uso. Não apagar `writing_attempts` com entregas.

## Decisões que continuam de Anderson

- D-W1: critérios/descritores finais da rubrica (hoje molde 4×5), faixa de
  palavras por nível e ligar ou não o LanguageTool
  (`LANGUAGETOOL_OPT_IN_ENABLED=true` + opt-in do aluno por envio).
- D-E1: evidência mínima obrigatória por aula/curso (hoje desligada;
  certificado não trava), reflexão obrigatória ou opcional.
- D-C1: conteúdo/sessões reais dos pilotos (molde em `lib/esa.ts`,
  `PILOT_TEMPLATES`, sem preço nem conteúdo inventados) e campos finais da
  análise de necessidades ESP.
- D-A1: cadastros Umami/Turnstile/Resend/Cal.com — **não cadastrados**
  neste patch. Quiz/frase/imagens usam só fontes gratuitas sem cadastro
  (Open Trivia CC BY-SA, Tatoeba CC BY, Wikimedia com licença guardada),
  com cache, timeout e fallback.

## Aceite manual sugerido

- Aluno: abrir aula com atividade Writing no A14, escrever, fechar a
  página, voltar (rascunho local+servidor), entregar, ver histórico.
- Professor: fila em `/professor/writing`, feedback + rubrica sem nota,
  pedir reescrita; aluno entrega v2 sem apagar a v1.
- Aula ESA: etapas Engage/Study/Activate visíveis em ordem; reflexão
  opcional; concluir sem evidência continua funcionando.
- Dashboard: frase do dia e quiz com fonte/licença; API externa fora do ar
  mostra fallback sem quebrar a página.
