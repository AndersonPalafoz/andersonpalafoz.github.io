-- Remoção do Google Classroom (24/12/2026, decisão de Anderson:
-- "O mesmo para o classroom", após remover o Google Calendar).
--
-- Apaga SOMENTE os dados importados do Classroom e as conexões OAuth
-- (tokens criptografados inclusos). Cursos internos, matrículas,
-- turmas externas, notas e progresso do site NÃO são tocados: nenhuma
-- tabela interna referencia estas tabelas (o vínculo curso importado ->
-- curso local era só uma coluna dentro de google_classroom_courses).
--
-- ORDEM: publicar primeiro o código sem Classroom (rotas/UI/cron fora);
-- só depois aplicar esta migração. Antes de aplicar: conferir restore
-- point/PITR no Neon e revogar o acesso do app na conta Google
-- (myaccount.google.com/permissions), pois os tokens somem com o DROP.
-- Idempotente: rodar de novo é no-op (IF EXISTS).
--
-- Rollback: não há rollback de dados importados (restaurar via PITR do
-- Neon se necessário). Recriar as tabelas vazias é possível reaplicando
-- 0084-0088, mas a integração não volta sem o código removido.

DROP TABLE IF EXISTS "google_classroom_rosters";
--> statement-breakpoint
DROP TABLE IF EXISTS "google_classroom_submissions";
--> statement-breakpoint
DROP TABLE IF EXISTS "google_classroom_coursework";
--> statement-breakpoint
DROP TABLE IF EXISTS "google_classroom_courses";
--> statement-breakpoint
DROP TABLE IF EXISTS "google_classroom_connections";
