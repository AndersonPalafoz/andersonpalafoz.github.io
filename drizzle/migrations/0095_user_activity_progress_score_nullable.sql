-- Nota vazia = NULL em userActivityProgress.score (24/12/2026).
--
-- Problema: a coluna nasceu `serial NOT NULL` (migração 0000). Sem nota
-- informada, o Postgres inventava uma nota pela sequence (1, 2, 3...), e
-- as fases 0-1 (speaking/listening sem correção) exigem nota vazia NULL,
-- nunca 0 nem 100. O código novo grava `score: null`, o que o NOT NULL
-- rejeita — esta migração precisa entrar ANTES do código.
--
-- Aditiva/idempotente e sem perda: nenhum dado é apagado ou reescrito;
-- notas existentes ficam exatamente como estão. Rodar de novo é no-op
-- (DROP DEFAULT/DROP NOT NULL/TYPE integer repetidos não falham e a
-- sequence já removida é ignorada).
--
-- Rollback (só se nenhuma linha tiver score NULL; com NULLs o SET NOT
-- NULL falha e o rollback exige decisão sobre essas linhas — nunca
-- preencher com 0/100):
--   ALTER TABLE "userActivityProgress" ALTER COLUMN "score" SET NOT NULL;

-- 1) Sem default: insert sem nota grava NULL, não o próximo da sequence.
ALTER TABLE "userActivityProgress" ALTER COLUMN "score" DROP DEFAULT;
--> statement-breakpoint
-- 2) Nota vazia permitida.
ALTER TABLE "userActivityProgress" ALTER COLUMN "score" DROP NOT NULL;
--> statement-breakpoint
-- 3) Tipo final explícito: integer nullable (serial já é integer por
--    baixo; o USING preserva cada valor existente).
ALTER TABLE "userActivityProgress"
  ALTER COLUMN "score" TYPE integer USING "score"::integer;
--> statement-breakpoint
-- 4) Remove a sequence órfã do antigo serial, qualquer que seja o nome
--    dela neste banco. Sem sequence, nenhuma nota volta a ser inventada.
DO $$
DECLARE
  seq text;
BEGIN
  seq := pg_get_serial_sequence('"userActivityProgress"', 'score');
  IF seq IS NOT NULL THEN
    EXECUTE format('ALTER SEQUENCE %s OWNED BY NONE', seq);
    EXECUTE format('DROP SEQUENCE IF EXISTS %s', seq);
  END IF;
END $$;
