# Gate de publicação — nota vazia NULL (migração 0095)

Estado em 24/12/2026: código e migração prontos e testados nesta branch;
**0095 ainda NÃO aplicada em produção** — o ambiente desta frente não
tinha `NEON_DATABASE_URL`/`DATABASE_URL` nem chave da API do Neon, e o
segredo não foi lido da Vercel para não expô-lo. Anderson autorizou
publicar o lote seguro; a sequência abaixo é o que falta, nesta ordem.

## Por que a migração entra antes do código

`userActivityProgress.score` nasceu `serial NOT NULL` (migração 0000):
sem nota informada, o Postgres inventava uma nota pela sequence
(1, 2, 3...). As fases 0-1 (speaking/listening sem correção do
professor) exigem nota vazia `null`, nunca 0 nem 100. O código novo
grava `score: null` (schema Drizzle `integer("score")` nullable), o que
o `NOT NULL` atual rejeita em produção. Publicar o código antes da
migração quebra envio/exclusão de speaking e a correção sem nota.

## Sequência segura

1. Registrar ponto de restauração do Neon (branch/PITR gratuito) e o
   instante UTC — `scripts/apply-0095-score-nullable.mjs` imprime
   `restore_point_utc` antes de aplicar.
2. Aplicar a migração (aditiva/idempotente, nenhum dado apagado ou
   reescrito; notas existentes ficam como estão):

   ```bash
   NEON_DATABASE_URL=... node scripts/apply-0095-score-nullable.mjs
   ```

   O script confere antes/depois e falha se a coluna não terminar
   `integer`, nullable, sem default e sem sequence, ou se o total de
   linhas mudar. A URL vem só do ambiente e nunca é impressa.
3. Conferência manual equivalente:

   ```sql
   SELECT data_type, is_nullable, column_default
   FROM information_schema.columns
   WHERE table_name = 'userActivityProgress' AND column_name = 'score';
   -- esperado: integer | YES | (null)
   SELECT pg_get_serial_sequence('"userActivityProgress"', 'score');
   -- esperado: null
   ```
4. Só então publicar o código desta branch, com CI/preview verdes.
5. Reteste logado: aluno envia speaking (nota vazia, "Aguardando
   nota"), professor corrige sem nota e com nota, aluno exclui a
   gravação — nenhum erro e nenhuma nota 0/100 inventada.

## Ressalva: notas falsas antigas

Linhas antigas criadas sem nota receberam valor da sequence (ex.: 1, 2,
3) e a 0095 **não** as reescreve — apagar/zerar dado existente exige
decisão separada de Anderson, com levantamento de quantas linhas são
provavelmente falsas (ex.: `score` pequeno em atividade speaking sem
`teacherFeedback`). Nada foi alterado aqui.

## Rollback

- **Antes de publicar o código:** migração sozinha é inofensiva
  (código antigo só lê/grava inteiros). Não precisa desfazer.
- **Depois de publicar:** reverter o deploy primeiro. Voltar o banco
  para `NOT NULL` só é possível se nenhuma linha tiver `score NULL`;
  com NULLs, exige decisão sobre essas linhas — nunca preencher com
  0/100:

  ```sql
  ALTER TABLE "userActivityProgress" ALTER COLUMN "score" SET NOT NULL;
  ```
