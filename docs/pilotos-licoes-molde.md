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

## Mídia licenciada incluída (24/12/2026)

- `lib/pilotos-midia-licenciada.ts` — registro dos 12 itens do pacote
  `site-midia-direitos-20261224` (own-work, domínio público ou CC BY;
  nenhum NC/ND/BY-SA), com fonte, autor, licença, URL quando externa,
  data, modificações, nível, porquê, tarefa, alt, crédito visível,
  bytes e sha256. `pilotMediaLicenseVetoes()` roda a ficha de licença
  em todos; `pilotMediaStudentPayload()` projeta só o que uma futura
  tela do aluno pode ver (sem gabarito/transcrição, `preload="none"`).
- `public/pilotos-midia/` — SVG próprios, trecho de Alice em domínio
  público e `REGISTRO-MIDIA.json/.csv` junto dos arquivos.
- Página `/professor/pilotos` ganhou a seção "Mídia licenciada dos
  pilotos (molde)": imagem com alt/legenda/crédito, áudio/vídeo com
  `preload="none"` quando o arquivo existir.
- Binários (5 MP3, 2 MP4, 1 JPG CC BY) incluídos em 24/12/2026
  codificados em base64 em `lib/pilotos-midia-binarios/` (o conector
  GitHub só envia texto UTF-8), servidos só pela rota autenticada
  `/api/professor/pilotos-midia/<id>` (`requireTeacherOrAdmin`, com
  `Range` para o player no celular). Fora de `public/`, sem URL pública
  e fora do payload do aluno. Voz sintética é molde; voz humana é
  decisão de Anderson. Conteúdo segue molde não aprovado, sem preço e
  sem liberação ao aluno; aprovar/liberar continua gate dele.
