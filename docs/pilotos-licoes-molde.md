# Pilotos de lição presencial L1–L3 — molde incorporado (não aprovado)

Incorporação segura do protótipo isolado de 24/12/2026
(`site-pilotos-licoes-correcao-20261224`) nesta integração. Entrou só a
estrutura; o conteúdo continua fora do site até Anderson aprovar.

## O que entrou

- `lib/pilotos-licoes-molde.ts` — esqueleto dos dois pilotos (tradicional
  começar do zero; ESP trabalho/entrevista): 9 passos antes/durante/depois,
  ESA engage→study→activate, seis frentes (listening, speaking, reading,
  writing, grammar, vocabulary) e tempos estimados do molde. Objetivo,
  palavras-alvo e enunciados são placeholders `[Anderson preenche: ...]`.
- Regras L1 (tela da lição: um passo por tela, objetivo e palavras-alvo
  visíveis, rascunho só no aparelho, sem correção fingida) e L2
  (imprimível A4 P&B da mesma fonte única, offline, QR só com URL real).
- L3 — `pilotSkeletonGaps` (checklist de lacunas; o molde nunca se declara
  pronto) e `validateMediaLicenseRecord` (ficha obrigatória: fonte, autor,
  licença, URL https, data de conferência, porquê; nunca NC; ND só sem
  adaptar; BY-SA só com aprovação expressa de Anderson).
- `app/professor/pilotos/page.tsx` — página do molde sob o portal do
  professor (layout exige acesso de professor e marca noindex), ligada no
  painel e na navegação docente.

## O que NÃO entrou (gates de Anderson)

- Nenhum conteúdo de lição aprovado: temas, diálogos/textos, palavras-alvo,
  anúncio do ESP, faixa exata e seleção de itens de fixação (D-C1).
- Nenhum preço: valor segue a regra da modalidade vigente, fora daqui.
- Nenhum gabarito nem transcrição no site: material do aluno nunca carrega
  resposta; gabarito do professor será arquivo próprio, fora desta página.
- Nenhuma mídia/áudio selecionado: briefs seguem sem arquivo; seleção exige
  ficha de licença conferida arquivo a arquivo e aprovação.
- Nenhuma migração nova por causa dos pilotos; publicação segue gate
  separado, junto do lote fases 4–6/medalhas.
