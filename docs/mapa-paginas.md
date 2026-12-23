# Mapa de páginas do site — 23/12/2026

90 rotas (app/**/page.tsx). Mexida = arquivo alterado nas PRs #160–#166
ou no lote local de botões/aparência de 23/12 (ainda sem publicar).
Prioridade por sinais no código atual: rounded-3xl, tabela sem rolagem,
página longa (>350 linhas). Mexida não é aprovada: várias ainda melhoram.

Mexidas: 51 · Não mexidas: 39

Atualização 23/12 (botões/aparência, lote local sem publicar):
/admin/aulas, /admin/blog, /cursos/[id] (+ aula), /professor/alunos/ficha,
/admin/medalhas, /dashboard/aluno-externo e /dashboard/historico —
botão destrutivo/ConfirmDialog, chevrons 44px com aria-label, gráfico nas
cores da marca, pill/hover que clareia fora, cards rounded-lg, p-5 sm:p-8,
labels htmlFor e progressbar com aria. Sinais e prioridades abaixo foram
regenerados do código atual (rounded-3xl/tabela/linhas); edições locais
concorrentes em outras rotas só entram como “mexida” quando forem
integradas, mas os sinais já refletem o código presente na árvore.

| Rota | Mexida #160–166 + lote local | Último toque | Prioridade | Sinais |
|---|---|---|---|---|
| /professor/alunos/diretorio | NÃO | 2026-12-21 | Média | tabela, 442 linhas |
| /professor/progresso-aulas | NÃO | 2026-12-21 | Média | 392 linhas |
| /admin/mensagens | NÃO | 2026-12-21 | Baixa | — |
| /admin/forum | NÃO | 2026-12-21 | Baixa | — |
| /verificar/[code] | NÃO | 2026-12-22 | Baixa | — |
| /professor/alunos | NÃO | 2026-12-22 | Baixa | — |
| /pagamento/sucesso | NÃO | 2026-12-21 | Baixa | — |
| /admin/cupons | NÃO | 2026-12-22 | Baixa | — |
| /admin/atividades | NÃO | 2026-12-22 | Baixa | — |
| /dashboard/anotacoes | NÃO | 2026-12-21 | Baixa | — |
| /dashboard/calendario | NÃO | 2026-12-21 | Baixa | — |
| /dashboard/perfil | NÃO | 2026-12-21 | Baixa | — |
| /politica-privacidade | NÃO | 2026-12-21 | Baixa | — |
| /dashboard/cursos | NÃO | 2026-12-21 | Baixa | — |
| /verificar | NÃO | 2026-12-22 | Baixa | — |
| /dashboard/biblioteca | NÃO | 2026-12-21 | Baixa | — |
| /dashboard/turmas-internas | NÃO | 2026-12-22 | Baixa | — |
| /admin/certificados | NÃO | 2026-12-22 | Baixa | — |
| /professor/certificados | NÃO | 2026-12-22 | Baixa | — |
| /termos | NÃO | 2026-12-22 | Baixa | — |
| /dashboard/certificados | NÃO | 2026-12-22 | Baixa | — |
| /primeiro-acesso | NÃO | 2026-12-22 | Baixa | — |
| /professor/cursos | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-internas | NÃO | 2026-12-21 | Baixa | — |
| /dashboard/atividades | NÃO | 2026-12-21 | Baixa | — |
| /acesso-pendente | NÃO | 2026-12-21 | Baixa | — |
| /acesso-negado | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-internas/[id] | NÃO | 2026-12-21 | Baixa | — |
| /objetivos/comecar-do-zero | NÃO | 2026-12-22 | Baixa | — |
| /objetivos/jovens-e-reforco-escolar | NÃO | 2026-12-22 | Baixa | — |
| /objetivos/trabalho-e-entrevista | NÃO | 2026-12-22 | Baixa | — |
| /objetivos/viagem-e-conversacao | NÃO | 2026-12-22 | Baixa | — |
| /professor/turmas-externas/[id] | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-externas | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-externas/[id]/editar | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-externas/alunos | NÃO | 2026-12-21 | Baixa | — |
| /professor/turmas-externas/criar | NÃO | 2026-12-21 | Baixa | — |
| /admin/materiais | NÃO | 2026-12-22 | Baixa | — |
| /professor/materiais | NÃO | 2026-12-22 | Baixa | — |
| /admin/cursos | sim | 2026-12-23 | Média | 1271 linhas |
| /professor/tarefas | sim | 2026-12-23 | Média | 939 linhas |
| /professor/alunos/ficha | sim | 2026-12-23 | Média | 632 linhas |
| /admin/relatorios-academicos | sim | 2026-12-23 | Média | tabela, 620 linhas |
| /admin/aulas | sim | 2026-12-23 | Média | 576 linhas |
| /admin/medalhas | sim | 2026-12-23 | Média | tabela, 536 linhas |
| /cursos/[id]/aulas/[lessonId] | sim | 2026-12-23 | Média | 515 linhas |
| /cursos/[id] | sim | 2026-12-23 | Média | 500 linhas |
| /admin/blog | sim | 2026-12-23 | Média | 469 linhas |
| /admin/usuarios | sim | 2026-12-23 | Média | tabela, 437 linhas |
| /sobre | sim | 2026-12-23 | Média | 396 linhas |
| /dashboard/historico | sim | 2026-12-23 | Média | 390 linhas |
| /materiais | sim | 2026-12-23 | Média | 351 linhas |
| /dashboard | sim | 2026-12-23 | Média | tabela |
| /planos | sim | 2026-12-23 | Média | tabela |
| /admin/relatorios | sim | 2026-12-23 | Média | tabela |
| /professor | sim | 2026-12-23 | Média | tabela |
| /admin/cursos/audit | sim | 2026-12-23 | Média | tabela |
| /pagamento/recibo/[id] | sim | 2026-12-23 | Média | tabela |
| /admin/chamada | sim | 2026-12-23 | Média | tabela |
| /admin/auditoria | sim | 2026-12-23 | Média | tabela |
| /admin/liberacao-acesso | sim | 2026-12-23 | Baixa | — |
| /blog/[slug] | sim | 2026-12-23 | Baixa | — |
| /admin | sim | 2026-12-23 | Baixa | — |
| /admin/matriculas | sim | 2026-12-23 | Baixa | — |
| /admin/reviews | sim | 2026-12-23 | Baixa | — |
| /cursos | sim | 2026-12-23 | Baixa | — |
| /contato | sim | 2026-12-23 | Baixa | — |
| /salvador | sim | 2026-12-23 | Baixa | — |
| /admin/cursos/[id]/modulos | sim | 2026-12-23 | Baixa | — |
| /professor/boletim/[studentId] | sim | 2026-12-23 | Baixa | — |
| /login | sim | 2026-12-23 | Baixa | — |
| /materiais/[id] | sim | 2026-12-23 | Baixa | — |
| /admin/anotacoes | sim | 2026-12-23 | Baixa | — |
| /niveis | sim | 2026-12-23 | Baixa | — |
| /dashboard/meus-cursos | sim | 2026-12-23 | Baixa | — |
| /dashboard/desejos | sim | 2026-12-23 | Baixa | — |
| /dashboard/notificacoes | sim | 2026-12-23 | Baixa | — |
| /forum | sim | 2026-12-23 | Baixa | — |
| /admin/avaliacoes | sim | 2026-12-23 | Baixa | — |
| /dashboard/compras | sim | 2026-12-23 | Baixa | — |
| /cadastro | sim | 2026-12-23 | Baixa | — |
| /faq | sim | 2026-12-23 | Baixa | — |
| /redefinir-senha | sim | 2026-12-23 | Baixa | — |
| /dashboard/aluno-externo | sim | 2026-12-23 | Baixa | — |
| /blog | sim | 2026-12-23 | Baixa | — |
| /dashboard/speaking | sim | 2026-12-23 | Baixa | — |
| /dashboard/trilha | sim | 2026-12-23 | Baixa | — |
| / | sim | 2026-12-23 | Baixa | — |
| /depoimentos | sim | 2026-12-23 | Baixa | — |
| /teste-de-nivel | sim | 2026-12-23 | Baixa | — |
