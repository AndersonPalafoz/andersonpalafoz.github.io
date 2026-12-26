# Política de armazenamento — tudo grátis, sem esgotar

Decisão de Anderson em 26/12/2026: evitar que Vercel, Neon ou Supabase
esgotem, sem pagar nada. Vale para site, cursos, materiais e blog.

## Onde cada coisa mora

| Conteúdo | Lugar | Limite gratuito de referência |
|---|---|---|
| Código e páginas | Vercel Hobby | 100 GB transferência/mês; 100 deployments/dia |
| Dados (alunos, cursos, notas) | Neon Postgres | 1 GB/projeto; 100 CU-horas/mês; 5 GB egress/mês |
| Arquivos (áudio, imagem, certificado) | Supabase Storage | 1 GB arquivos; 5 GB + 5 GB cached egress/mês |
| Mídia de terceiro legal | Link externo/embed oficial | 0 byte nosso; crédito, licença, data e tarefa registrados |

Texto de curso/material/blog é leve (KB). O que esgota é mídia pesada,
deployment repetido e arquivo duplicado — é isso que esta política controla.

## Quotas e guardas (código)

- `public/` no repositório: máximo 25 MB no total, 2 MB por arquivo
  (`pnpm run storage:audit`, falha se estourar). PDF/imagem maior vai para
  o Supabase ou vira link externo legal, nunca para o repo.
- Imagem educacional: máximo 5 MB, compressão no cliente antes do upload
  (WebP/JPEG, lado maior ~1600 px; capa ~1200 px; avatar 2 MB).
- Áudio de Speaking/feedback: máximo 5 MB. Listening do professor: 15 MB.
  Preferir Opus/WebM ou MP3 64–96 kbps mono; WAV só se indispensável.
- Certificado PDF: máximo 5 MB, bucket privado.
- Vídeo: nunca hospedar arquivo nosso nem de terceiro; só embed/link
  oficial legal com registro de direitos. Áudio/vídeo 100% IA não entra.
- Deduplicação: upload educacional e de áudio usa nome por hash do
  conteúdo (`lib/storage-policy.ts`); mesmo arquivo não duplica no bucket.
- Banco: nunca guardar arquivo/base64 no Postgres; só caminho/URL e
  metadados. Paginação em listas; índice antes de varredura grande.

## Alertas e monitoramento

- 50% de qualquer quota: alertar no relatório semanal.
- 70%: agir — comprimir, deduplicar, apagar órfão/lixeira antiga com
  aprovação, reduzir deployments (agrupar merges; preview só quando útil).
- 85%: parar mídia nova até limpar ou migrar; texto continua.
- Rotina semanal (segundas ~09:33): rodar `pnpm run storage:audit`,
  conferir uso Vercel/Neon/Supabase nos painéis, deployments da semana e
  registrar percentuais no relatório. Sem número conferido, não afirmar uso.

## Retenção e backup

- Deployments: manter produção atual + anterior para rollback; previews
  antigos são descartáveis. Não apagar produção sem aprovação.
- Lixeira do site: exclusão definitiva só superadmin digitando EXCLUIR,
  como já é; órfãos de storage entram na lista semanal para decisão dele.
- Áudio de aluno: reter só pelo tempo pedagógico/legal definido; exclusão
  pedida pelo aluno apaga do bucket (já implementado).
- Backup: Neon Free PITR de 6h e Supabase Free sem backup automático —
  backup real cifrado fora dos dois continua pendente de senha/destino dele.
  Backup não mora no mesmo serviço que ele protege.

## Crescimento esperado

Cursos Básico 1/2 e Intermediário/Superior em texto: poucos MB no banco.
52 posts e 12 materiais/ano: leve se imagem for comprimida e PDF enxuto.
Risco real é turma grande gravando Speaking toda semana e listening em WAV:
com Opus e quota de 5 MB, 1 GB do Supabase comporta milhares de áudios
curtos; ao passar de 70%, migrar arquivo antigo para destino gratuito
aprovado por ele (ex.: Cloudflare R2 gratuito, hoje sem ativar) ou limpar
retenção — nunca ativar cobrança sem decisão expressa.
