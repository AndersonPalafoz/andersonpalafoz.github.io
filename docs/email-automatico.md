# E-mail automático gratuito — Anderson Palafoz

## O que já está no código
- Contato pelo site (`/contato`): salva a mensagem, notifica Anderson
  (responder vai para o e-mail de quem escreveu) e manda confirmação
  automática para a pessoa — **só quando o Resend aceita o envio**; a tela
  nunca afirma confirmação que não saiu.
- Experimental: continua pelo WhatsApp Business gratuito (mensagem guiada);
  confirmação por e-mail entra pelo mesmo caminho do contato quando a pessoa
  escreve pelo formulário.
- Senha temporária de aluno externo e recuperação de senha usam o mesmo
  remetente.
- Variáveis (Vercel → Settings → Environment Variables, Production):
  `RESEND_API_KEY` e `RESEND_FROM_EMAIL`. Sem a chave, nada é enviado e
  nada finge sucesso.

## Limite do gratuito sem domínio
O remetente de teste `onboarding@resend.dev` só entrega para o e-mail dono
da conta Resend. Para confirmar para qualquer visitante, o Resend exige um
domínio verificado seu. Sem domínio próprio, a confirmação automática para
visitantes **não funciona** — não é bug do site.

## Passo gratuito do Anderson (sem contratar nada)
1. Criar conta gratuita em resend.com com o e-mail dele (plano free).
2. Se/quando tiver um domínio próprio: Resend → Domains → Add Domain,
   copiar os registros DNS (DKIM/SPF) exatamente para o provedor do domínio
   e aguardar "Verified".
3. Resend → API Keys → criar chave "Sending access".
4. Vercel → projeto andersonpalafoz → Settings → Environment Variables:
   `RESEND_API_KEY` = chave criada; `RESEND_FROM_EMAIL` =
   `noreply@seudominio` (domínio verificado). Redeploy.
5. Testar: enviar mensagem pelo /contato com outro e-mail e conferir
   notificação + confirmação.

Nenhum e-mail responde em nome do Anderson além da confirmação automática
de recebimento aprovada; resposta de verdade continua sendo dele.
