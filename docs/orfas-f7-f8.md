# Páginas e APIs órfãs (F7/F8) — disposição em 24/12/2026

Origem: auditoria geral 24/12/2026, frente F (F7 páginas órfãs, F8 APIs
sem chamador), confirmada na reauditoria. Anderson: "Faça ... órfãs".
Nenhuma rota foi apagada; cada item abaixo tem entrada, chamador ou
decisão registrada. O contrato `app/orfas-f7-f8.test.ts` trava isto.

## F7 — páginas

| Rota | Disposição |
|---|---|
| `/forum` | Ligada: rodapé "Recursos" e área do aluno ("Fórum de dúvidas"). Segue `noindex` e com moderação (`/admin/forum`). |
| `/professor/boletim/[studentId]` | Ligada da ficha única do aluno, na seção "Notas / boletim", só em matrícula externa (contexto do boletim), com `offerId`/`courseOfferStudentId` quando existem. |
| `/admin/relatorios` | Entrada própria no menu admin: "Estatísticas gerais". `/admin/relatorios-academicos` virou "Relatórios acadêmicos". Sem redirect: são telas diferentes e nenhuma função se perde. |
| `/depoimentos` | Órfã intencional: `noindex`, fora do sitemap e sem link até haver depoimento real autorizado. Não linkar. |

## F8 — APIs sem chamador (13 na auditoria; Classroom já removida)

Ligadas nesta rodada:

- `/api/admin/messages/count` — centro de ações do admin usa o contador
  (antes baixava a lista inteira). Erro virou HTTP 500 (erro ≠ zero).
- `/api/admin/trash-count` — item "Itens na lixeira" no centro de ações.
- `/api/professor/external-classes/ical` — botão "Baixar calendário
  das turmas (.ics)" em `/professor/turmas-externas`.

Mantidas sem UI, com guarda conferida, aguardando decisão específica
(não ligar às pressas):

- `/api/admin/articles`, `/api/admin/media`, `/api/admin/users/batch` —
  admin/professor; provável legado ou função futura. Apagar exige
  decisão e remoção de arquivos (fora do snapshot).
- `/api/admin/external-students/access` — cria conta/senha temporária;
  ligar UI é decisão de fluxo sensível, não desta rodada.
- `/api/apis/books`, `/api/apis/dictionary`, `/api/apis/images` — proxies públicos com rate
  limit das APIs gratuitas aprovadas, ainda sem consumidor; manter
  até o plano de uso (palavra clicável usa outra rota).
- `/api/leaderboard` — ranking desligado em 24/12/2026: aluno aprovado
  recebe 404 antes de qualquer consulta ao banco, sem nome/XP de colega;
  sem sessão continua 401. UI só com decisão de privacidade.
- `/api/messages` — mensagens diretas já endurecidas (rate limit,
  escape de HTML, só aprovados); UI própria é decisão de produto.

## Payment Links da vitrine

Registro em `lib/payment-links-vitrine.ts`: 3 links ativos verificados
em 24/12/2026, sem cupom (`allow_promotion_codes` desligado), sem URL
pública na vitrine até corrigir "AndersonEdu" nas descrições no painel
e reverificar com a Stripe reconectada. Pedido segue pelo WhatsApp,
entrega manual do PDF por e-mail em até 1 dia útil.
