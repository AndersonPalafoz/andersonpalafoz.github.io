# Checklist de painéis — segurança (lote 5, 26/12/2026)

Itens do fim do relatório de segurança ("Conferir no painel") mais Google
OAuth. **Nenhum painel foi acessado nesta rodada**: não há rota segura
autorizada aqui (sem navegador logado do Anderson, sem credencial nova).
Cada item diz o que conferir, o esperado e o que fazer se divergir.
Marcar data + quem conferiu ao concluir; divergência vira correção em
lote próprio, nunca ajuste silencioso.

## Neon

- [ ] Janela real de PITR/backup do plano atual (quantas horas/dias) e se
      existe branch de backup/restore point recente.
      Esperado: janela conhecida e registrada; antes de aplicar migração
      (ex.: 0105) criar restore point e anotar o horário.
- [ ] DSN de produção com `sslmode=require` (ou equivalente) e endpoint
      pooler, sem segredo em `NEXT_PUBLIC_*`.
- [ ] Papéis/credenciais do banco: quem tem acesso total; existe usuário
      somente-leitura para relatórios/backup? Se não, criar um para o
      backup (decisão do Anderson) em vez de reusar a credencial do app.
- [ ] Rotação da credencial do app registrada (data da última troca).

## Supabase (só Storage; banco é o Neon)

- [ ] Flag público/privado de cada bucket: `profile-avatars`,
      `educational-images`, `learning-audio`, `certificates`,
      `signed-certificates`, `course-media`, `certificate-templates`.
      Esperado: privados `learning-audio`, `certificates`,
      `signed-certificates` e `course-media`; avatar/mídia educacional
      conforme decisão consciente registrada (lote 4).
- [ ] Policies de Storage: nenhum acesso `anon`/`authenticated` a bucket
      privado; escrita só via `service_role` no servidor.
- [ ] RLS/Data API do Postgres do projeto Supabase: sem tabela exposta via
      PostgREST para `anon` (o app não usa esse banco).
- [ ] Limites/MIME de cada bucket batendo com o código (tamanho máximo e
      tipos aceitos).
- [ ] Projeto não pausado por inatividade e plano/backup do Storage
      conhecidos (Free sem backup automático = risco registrado até o
      backup externo cifrado existir).

## Vercel

- [ ] Nenhum segredo como `NEXT_PUBLIC_*`; variáveis de produção revisadas
      (Neon, Supabase `service_role`, Stripe, NextAuth) só no servidor.
- [ ] `CRON_SECRET` criado no projeto para o cron diário de retenção
      (`/api/scheduled/retention`, lote 5) autenticar; sem ele a rota
      recusa e a retenção não roda.
- [ ] Cron configurado aceito no plano gratuito (1x/dia) e primeira
      execução conferida nos logs (relatório de contagens, sem erro).
- [ ] Existe cron externo/Heartbeat chamando `/api/scheduled/cleanup-trash`?
      Se sim, registrar origem; se não, lixeira >30 dias segue manual até
      decisão de incluir no cron.
- [ ] Headers de IP (`x-real-ip`/`x-forwarded-for`) sobrescritos pela
      Vercel, não forjáveis pelo cliente.
- [ ] Deployment de produção = commit esperado da main (mergeado não é
      publicado); limite diário do plano gratuito respeitado na fila.

## Stripe

- [ ] Customers duplicados por e-mail (antes de apertar o limite de
      cupom do lote 3): listar duplicados e decidir fusão/manual.
- [ ] Cupons já resgatados por usuário, para não punir resgate legítimo
      antigo ao ligar a trava de 1 por usuário.
- [ ] Webhook de produção apontando para a URL certa, eventos certos e
      segredo de assinatura conferido (sem exibir o valor).
- [ ] Produtos/preços/links sem marca antiga (AndersonEdu) e Pix conforme
      decisão registrada; nenhum preço divergente do site sem registro.
- [ ] Modo live/teste conferido antes de qualquer teste de pagamento real.

## GitHub

- [ ] Permissões padrão do `GITHUB_TOKEN` mínimas (`contents: read` onde
      couber) e workflows com `permissions:` explícitas (lote 6).
- [ ] Proteção da `main`: PR obrigatório, CI verde exigido, quem pode
      aprovar/mergear e quem pode disparar workflow com segredo.
- [ ] Segredos de Actions: nenhum segredo de banco exposto a PR sem
      necessidade; lista de segredos revisada (nomes, não valores).
- [ ] Actions fixadas por SHA ou decisão registrada de manter por tag.
- [ ] Dependabot/auditoria de dependências e scanner de segredos ativos
      ou decisão registrada (lote 6).

## Google OAuth

- [ ] Cliente OAuth do projeto: origens JavaScript e URIs de redirect só
      do domínio de produção (e localhost só se for de desenvolvimento,
      removido do cliente de produção).
- [ ] Escopos pedidos só `openid email profile`; nenhum escopo extra
      (Drive/Calendar/Classroom removidos não voltam sem decisão).
- [ ] Tela de consentimento: nome/logo do app = marca atual, e-mail de
      suporte certo, status de publicação/verificação conhecido.
- [ ] Segredo do cliente guardado só como variável de servidor na Vercel;
      data da última rotação registrada.
- [ ] Usuários de teste removidos se o app estiver em produção; contas com
      acesso ao projeto Google Cloud revisadas (só quem precisa).
