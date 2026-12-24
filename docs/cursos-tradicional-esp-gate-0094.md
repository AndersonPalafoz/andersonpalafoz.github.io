# Gate de publicação — cursos Tradicional × ESP (migração 0094)

Estado em 23/12/2026: Anderson aprovou a sequência; ponto de
restauração PITR registrado antes da migração e 0094 **aplicada e
conferida** no Neon (tabela/colunas presentes, cursos existentes
intactos e nenhum reclassificado). Fundação + Fase 2 (trilha do
professor, trilha do aluno, classificação, camadas de material) seguem
para publicação com CI/preview verdes.

## Por que o código não pode ir antes da migração

`drizzle/schema.ts` passa a declarar as colunas novas em `courses`,
`materials`, `activities` e `class_sessions`. Consultas existentes que
selecionam a tabela inteira (ex.: `getCourses`, `getMaterials`) geram
SQL com essas colunas. Sem a migração no Neon, essas consultas quebram
em produção. As rotas novas da trilha têm gate próprio (503
`MIGRATION_0094_PENDING`), mas isso não protege as rotas antigas.

## Sequência segura aprovada e executada até a conferência

1. Backup/ponto de restauração do Neon (branch do banco, gratuito).
2. Aplicar `drizzle/migrations/0094_cursos_finalidade_camadas.sql`
   (aditiva e idempotente; nenhum dado apagado, nenhum curso
   reclassificado).
3. Conferir: `SELECT count(*) FROM information_schema.columns WHERE
   table_name='course_sessions';` > 0 e colunas `courses.purpose`,
   `materials.audience`, `activities.sessionId` presentes.
4. Só então publicar o código (PR a partir da branch da frente), com CI
   e preview verdes.
5. Reteste logado: admin classifica 1 curso, professor monta 1 sessão,
   aluno matriculado vê a trilha sem gabarito/roteiro.

## Rollback

- **Antes de publicar o código:** a migração sozinha é inofensiva
  (colunas/tabela novas, código antigo ignora). Não precisa desfazer.
- **Depois de publicar, se algo quebrar:** reverter o deploy primeiro
  (código antigo + banco novo funciona). Só desfazer o banco se houver
  certeza de que nenhum dado novo importa:

```sql
DROP TABLE IF EXISTS "course_sessions";
ALTER TABLE "courses" DROP COLUMN IF EXISTS "purpose";
ALTER TABLE "courses" DROP COLUMN IF EXISTS "esp_area";
ALTER TABLE "courses" DROP COLUMN IF EXISTS "target_outcome";
ALTER TABLE "courses" DROP COLUMN IF EXISTS "syllabus";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "sessionId";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "phase";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "audience";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "kind";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "version";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "print_in_class";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "downloadable";
ALTER TABLE "materials" DROP COLUMN IF EXISTS "alt_text";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "sessionId";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "phase";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "required";
ALTER TABLE "activities" DROP COLUMN IF EXISTS "graded";
ALTER TABLE "class_sessions" DROP COLUMN IF EXISTS "planned_session_id";
```

Atenção: `DROP TABLE course_sessions` apaga trilhas já montadas e os
vínculos `sessionId` viram órfãos se as colunas forem mantidas — por
isso o rollback de banco é último recurso, nunca automático.

## Decisões D1–D6 aprovadas por Anderson em 23/12/2026

D1 Tradicional + Fins Específicos; D2 ESP só trabalho/entrevista e
viagem/conversação (jovens/reforço = tradicional); D3 trilha própria por
nível; D4 análise curta objetivo/contexto/nível/prazo na experimental,
só área interna; D5 ESP sem EAD pleno no piloto; D6 particular = turma
de 1. Pilotos: começar do zero e trabalho/entrevista. Migração 0094
foi aprovada separadamente, aplicada e conferida em 23/12/2026.
Recomendações do plano já aplicadas onde não inventam conteúdo, preço
nem piloto: D7 objetivo do professor só do professor, D14 classificação
só da administração, D16/D20 modalidade derivada (EAD assistido
próprio), D30 PDF baixável salvo marcação contrária, D31 slides
separados, D32 plano interno + resumo público, D34 congelamento de
versão por turma (função pronta, sem turma piloto ainda).
