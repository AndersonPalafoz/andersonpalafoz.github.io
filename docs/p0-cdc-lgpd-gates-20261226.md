# P0 CDC/LGPD — o que foi feito sem migração e os gates de schema (26/12/2026)

Auditoria de checkout/cadastro/menor/ranking/speaking/certificado.
Nada aqui altera `app/termos` nem `app/politica-privacidade` (outro agente).

## Implementado sem migração

- **Checkout** (`app/api/stripe/checkout/route.ts` + `components/enroll-button.tsx`):
  - Sumário discriminado antes de pagar: item, taxas adicionais do site
    (R$ 0,00), total antes de cupom; desconto de cupom e total final no
    Stripe; arrependimento de 7 dias e disclaimer do certificado no resumo.
  - Aceite de termos/privacidade e declaração de maioridade ou de
    responsável legal são checkboxes separados; o servidor recusa sem os
    dois (`TERMS_ACCEPTANCE_REQUIRED` /
    `ADULT_OR_GUARDIAN_DECLARATION_REQUIRED`, HTTP 400) para curso e material.
  - O aceite é gravado nos metadados da sessão Stripe
    (`terms_version`, `privacy_version`, `terms_accepted_at`,
    `adult_or_guardian_declaration`) — prova sem coluna nova.
  - Preço confirmado × preço cobrado: divergência retorna
    `PRICE_CHANGED` (409) e exige nova confirmação.
  - Confirmação pós-pagamento discriminada (`app/pagamento/sucesso` +
    `app/api/stripe/session`): subtotal, desconto de cupom, impostos e
    total da sessão Stripe; compra de material agora identifica o item.
- **Cadastro** (`app/cadastro/page.tsx`, `app/api/auth/register/route.ts`,
  `app/api/user/request-role/route.ts`): mesmos dois checkboxes no cadastro
  por e-mail/senha e na solicitação de acesso de quem entrou por login
  social; servidor exige os dois antes de criar conta/enfileirar aprovação.
  **Limite:** sem coluna, esse aceite ainda não é persistido (gate 1).
- **Menor/responsável**: sem data de nascimento no schema, o bloqueio
  possível hoje é a declaração expressa acima (checkout, cadastro e
  solicitação). Identificar menor de fato exige o gate 2.
- **Speaking** (`app/cursos/[id]/aulas/[lessonId]/page.tsx` +
  `app/api/speaking/attempts/route.ts`): opt-in separado a cada envio,
  desmarcado por padrão, com autorização do responsável para menor; o
  servidor exige `speakingConsent=1` antes do upload
  (`SPEAKING_CONSENT_REQUIRED`, 400). Treino livre não envia nada e não
  pede opt-in. Persistência por tentativa: gate 3.
- **Ranking**: já estava desligado por decisão de 24/12/2026
  (`LEADERBOARD_GATE.enabled=false`; `/api/leaderboard` responde 404 antes
  do banco, sem nome/XP de terceiro). Mantido assim: nenhum menor (nem
  adulto) aparece em ranking. Religar exige o gate 4.
- **Certificado de curso livre**: disclaimer já existia em `/faq`,
  `/niveis`, `/planos` e `/sobre`; acrescentado onde a promessa aparecia
  sem ele: resumo do checkout, botão de certificado na página do curso
  (`components/certificate-modal.tsx`), `/dashboard/certificados`,
  verificação pública `/verificar/[code]` e rodapé do PDF emitido
  (emissões novas; PDFs já emitidos são preservados).

## Gates que exigem schema/migração (NÃO feitos — decisão + migração)

### Gate 1 — Prova persistente do aceite (cadastro e checkout)
Hoje só o checkout tem prova (metadados Stripe). Para cadastro,
solicitação de acesso e reaceite em mudança de termos, criar tabela
`consent_records` (append-only): `id`, `user_id` FK, `kind`
(`terms|privacy|adult_or_guardian|speaking|ranking`), `version`,
`accepted_at`, `ip_hash`, `user_agent_hash`, `source`
(`cadastro|request_role|checkout|speaking|perfil`), `revoked_at`.
Backfill: nenhum (não inventar aceite retroativo); contas existentes
reaceitam no próximo login/checkout. Ao aprovar, gravar também no
cadastro/request-role e ler a versão vigente de uma fonte única
(hoje `TERMS_VERSION`/`PRIVACY_VERSION` em `lib/consent-guardrails.ts`
precisam ser atualizados junto com as páginas).

### Gate 2 — Menor identificado e responsável vinculado
`users` não tem data de nascimento nem responsável. Para bloquear de
fato (e não só declarar): colunas `date_of_birth` (ou faixa etária
mínima necessária), `guardian_name`, `guardian_email`,
`guardian_consent_at`, `guardian_consent_version` — ou tabela
`guardians` se um responsável tiver vários alunos. Decisões antes da
migração: coletar nascimento de todos ou só declaração de faixa?
Verificação do responsável (link de confirmação no e-mail dele)?
Conta de menor sem consentimento confirmado fica `pending` até o
responsável confirmar. Enquanto isso, a aprovação manual da conta
continua sendo a barreira operacional.

### Gate 3 — Consentimento de Speaking persistido e revogável
Coluna em `speaking_attempts`: `consent_at`, `consent_version`,
`consent_by` (`student|guardian`). Com o gate 2, menor sem
`guardian_consent_at` não envia nem com opt-in marcado. Revogação =
exclusão das gravações (já existe no histórico) + registro no
`consent_records` do gate 1.

### Gate 4 — Ranking só com opt-in separado (menor: do responsável)
Antes de religar `LEADERBOARD_GATE`: coluna `ranking_opt_in_at` +
`ranking_opt_in_version` em `users` (ou `consent_records` kind
`ranking`), padrão desligado, saída a qualquer momento no perfil,
menor só com consentimento do responsável (gate 2) e exibição mínima
(primeiro nome ou apelido, nunca e-mail). A rota deve filtrar
`ranking_opt_in_at IS NOT NULL` dos dois lados (quem vê e quem aparece)
e os termos/privacidade precisam descrever o ranking como opt-in,
não como parte automática da autorização.

### Fora do código (operacional)
- Links de pagamento Stripe avulsos (WhatsApp/vitrine de materiais)
  não passam por este checkout: o aceite/resumo neles depende da
  configuração do Payment Link no Stripe (termos + campos) ou de
  enviar o comprador para o fluxo do site. Conferir antes de vender.
- `consent_collection.terms_of_service` do Stripe Checkout exige URL
  de termos configurada no dashboard Stripe; não foi ativado para não
  quebrar o checkout sem essa configuração conferida.
