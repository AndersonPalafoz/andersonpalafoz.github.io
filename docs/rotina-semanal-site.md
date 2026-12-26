# Rotina semanal do site — materiais, blog, SEO e conferências

> **Estado (23/12/2026): rotina autorizada por Anderson para rodar sem ele.**
> A autorização cobre **preparar, conferir e propor**. Ela **não** cobre
> publicar: conteúdo novo, material novo e qualquer preço só vão ao ar com
> aprovação explícita dele (gate abaixo). Tudo gratuito: nenhum serviço,
> conta, domínio ou ferramenta paga entra nesta rotina.

Site: https://andersonpalafoz.vercel.app — marca **Anderson Palafoz /
Professor de Inglês** (nunca "AndersonEdu", sem cara de escola). Logo nova
aprovada por ele em 22/12/2026 (vermelho `#B5121B`, azul-marinho `#0B1F3A`);
variações mantêm exatamente o desenho aprovado. Família e jogos das filhas
ficam fora do site inteiro.

Agendamento: cron `site-materiais-blog-semanal`, segundas ~09:33
(America/Bahia), dono `goal:personal-english-teaching-website`. É o único
cron desta rotina — não criar outro; ajustes são feitos nele.

## Gate de aprovação (regra dura)

Nada publica sem aprovação explícita de Anderson, item a item:

- post de blog novo ou editado;
- material gratuito ou pago novo, ou alteração de material publicado;
- preço novo ou alteração de qualquer preço existente;
- depoimento, foto, assinatura, vídeo ou texto em nome dele;
- envio de e-mail ou WhatsApp a alunos/visitantes em nome dele;
- compra de domínio, conta paga ou qualquer custo.

Sem o "pode publicar" dele, o item fica como **rascunho/proposta pendente**,
registrado no relatório da semana, e a rotina segue para as conferências.
Aprovação de um item não aprova os próximos.

## O que a rotina faz sozinha (sem ele)

### 1. Conferências (só leitura, sem alterar)

- [ ] Páginas públicas principais abrem sem erro: `/`, `/planos`, `/cursos`,
      `/niveis`, `/salvador`, `/sobre`, `/faq`, `/contato`, `/blog`,
      `/materiais`, `/teste-de-nivel`, `/termos`.
- [ ] Links internos dessas páginas sem destino quebrado (404) e sem link
      para rota removida; link quebrado vira item do relatório, não conserto
      silencioso em conteúdo.
- [ ] Preços conferidos **sem alterar**: os valores publicados em `/planos`
      batem com `/faq`, `/termos`, `/niveis` e `/salvador`. Divergência é
      reportada a ele; a rotina nunca "corrige" preço por conta própria.
      Referência atual publicada: individual online R$ 75/hora (4 aulas
      R$ 280; 8 aulas R$ 540), individual presencial em Salvador R$ 100/hora
      (4 aulas R$ 370; 8 aulas R$ 740), turma online R$ 450/mês. Se o site
      mostrar outro valor, vale o que está no site e a divergência é
      reportada — esta lista não é fonte para mudar preço.
- [ ] SEO básico: título e descrição presentes nas páginas públicas,
      `sitemap.xml` acessível e sem rota morta, página nova aprovada e
      publicada entrando no sitemap. Sem ferramenta paga de SEO.
- [ ] WhatsApp do site aponta para 71 99122-2257 e a experimental é descrita
      como online e curta (~30 min), sem promessa de vaga ou de fluência.
- [ ] Nenhum dado sensível dele ou da família no site (nascimento, endereço/
      bairro, família/filhos, documentos, assinatura não aprovada): só fato
      profissional verificável.


### 1b. Armazenamento (política de 26/12/2026)

- [ ] Rodar `pnpm run storage:audit` e registrar: `public/` em MB e % da
      quota de 25 MB, duplicados e arquivo acima de 2 MB.
- [ ] Conferir uso nos painéis Vercel (transferência e deployments da
      semana), Neon (GB do banco, CU-horas, egress) e Supabase (GB de
      arquivos e egress); registrar % de cada limite gratuito.
- [ ] Alertas: 50% alertar, 70% agir (comprimir, deduplicar, agrupar
      merges, listar órfãos/lixeira para decisão dele), 85% parar mídia
      nova até limpar/migrar. Detalhe em `docs/politica-armazenamento.md`.
- [ ] Nada apagar nem migrar sem aprovação dele; nenhum custo, nunca.

### 2. Proposta da semana (rascunho, nunca publicação)

- [ ] No máximo **um** rascunho por semana, escolhido entre: post de blog,
      material gratuito ou material pago — a partir da lista de temas em
      `docs/blog-semanal-proposta.md` ou de dúvida real registrada.
- [ ] Rascunho só usa **fatos já publicados no site** (formatos, níveis
      A1–B2, regras já publicadas) e conteúdo de ensino genérico conferido.
      Não inventar artigo como se fosse dele, depoimento, foto, assinatura,
      número de alunos, resultado ou preço.
- [ ] Material pago proposto vai **sem preço fechado**: a rotina pode sugerir
      faixa/valor como proposta, e ele decide. Sem decisão dele, nada entra
      na loja.
- [ ] Padrão visual vigente se um dia for aprovado: fundo branco, vermelho
      `#B5121B`, azul-marinho `#0B1F3A`, headers Arial Bold Italic, corpo
      18–22pt e nunca abaixo de 16pt, capa editorial sem cara de IA e sem
      rosto inventado, sem dourado em documentos.
- [ ] Guias de gramática ficam como estão (decisão dele), salvo novo pedido.

### 3. Relatório da semana (para ele, em pt-BR direto e completo)

- O que foi conferido e o resultado de cada item do checklist.
- Link quebrado, divergência de preço ou problema de SEO encontrado, com a
  página exata — sem ter alterado nada.
- Rascunho/proposta da semana (tema, público/nível, formato, o que entra) e,
  se for material pago, preço apenas como proposta.
- O que está pendente de aprovação dele e o próximo passo.
- Se nada mudou e nada foi proposto, dizer isso claramente — sem inventar
  novidade para preencher relatório.

## Itens que dependem dele (a rotina só lembra, não resolve)

- [ ] Assinatura do certificado (nenhuma apresentada foi aprovada; a do Drive
      não é dele — não usar).
- [ ] Foto definitiva dele para o site.
- [ ] Depoimentos reais de alunos (com autorização de quem deu).
- [ ] Vídeo de apresentação, se ele quiser gravar.
- [ ] Perfil da Empresa no Google (criação/verificação é dele).
- [ ] Resend/domínio: sem domínio próprio verificado, a confirmação
      automática para visitantes não funciona (ver
      `docs/resend-domain-readiness.md` e `docs/email-automatico.md`).
      Comprar domínio é decisão e custo dele — a rotina não compra, não cria
      conta paga e não troca remetente.

## Fora do escopo desta rotina

- Publicar, vender, alterar preço ou enviar mensagem sem o gate acima.
- Responder em nome dele (WhatsApp/e-mail): respostas automáticas só as
  gratuitas já configuradas por ele no WhatsApp Business.
- Mexer em áreas internas (dashboard/professor/admin), banco ou pagamentos.
- Qualquer custo: se um passo exigir pagar, ele para e vira item para ele.
