# Lista de paginação do site — 23/12/2026

Inventário: 90 páginas (23 admin, 17 professor, 17 aluno/dashboard, 33 públicas/outras), 23 tabelas em 19 arquivos. Componente único criado: `components/pagination-controls.tsx` (Anterior/Próxima, página/total, toque ≥44px, `paginate()`).

## Com paginação
- `/admin/atividades` servidor 25/página; `/admin/auditoria` servidor 25/página; `/admin/cupons` servidor 20; `/admin/relatorios-academicos` servidor 10 com total; `/admin/usuarios` cliente 10; `/admin` busca 5/seção com busca no servidor; `/professor` cursos carregar mais 4/+4; `/blog` carregar mais 6/+6; `/materiais` servidor carregar mais 12/lote; `/forum` servidor carregar mais 12/lote; `/admin/cursos/audit` servidor 15 com total.

## Corrigido nesta fase
- API `/api/admin/activity-logs` honra `limit/offset` e devolve `total/totalPages/hasMore` (antes ignorava e devolvia 100).
- `/forum` usa `limit/offset/hasMore` com botão Carregar mais (antes só 20 primeiros).
- Busca `/admin` envia `q` ao servidor (antes só enxergava 10 usuários + 10 cursos).
- Materiais 24→12/lote e auditoria 50→25/página para o Galaxy A14; botões Anterior/Próxima ≥44px; subtítulo de cupons corrigido para 20/página.

## Sem paginação — prioridade seguinte
- P1 admin: matrículas, chamada, fórum moderação, reviews, certificados, cursos/lixeira, materiais, blog, mensagens (teto 200), liberação de acesso, medalhas.
- P1 professor: diretório de alunos, alunos, tarefas, progresso-aulas, turmas externas/internas detalhe.
- P1 aluno: histórico, notificações (teto 50), anotações, compras, certificados, atividades, biblioteca.
- P1 público: catálogo `/cursos`, comentários blog/materiais.
- P2/não paginar: módulos/aulas reordenáveis, turmas e meus cursos (volume baixo, busca basta), páginas estáticas.

## Regras
Cards mobile 10–12/página; tabelas 20–25; público carregar mais 12. Busca/filtro no servidor reseta a página. Exportação CSV e seleção em lote continuam sobre todos os filtrados, não só a página. Tetos silenciosos restantes devem virar paginação ou aviso explícito.
