# Registro de mídia — fonte, autor, licença, data e porquê

Regra de Anderson (23/12/2026): nenhuma mídia sem fonte/autor/licença/
data/porquê verificáveis; nunca NC/ND; adaptar o arquivo à obra
pedagógica (não republicar como banco de mídia); cautela com marcas e
pessoas identificáveis. Mídia sem licença verificável = bloqueada.

**Regra do PR:** toda mídia nova entra neste registro no mesmo PR que a
publica. PR com mídia nova e sem linha aqui = mídia bloqueada na revisão.

## Bloqueio automático

Mídia só publica com TODOS: fonte (URL da página da obra), autor,
licença da lista permitida (own-work, CC0-1.0, PDM-1.0, CC-BY-x.y, ou
licença da plataforma nomeada com registro próprio), versão+URL da
licença quando CC, data de conferência, porquê/objetivo e modificações
declaradas. Faltou um = placeholder honesto ou descarte — nunca
licença/autor inventados. NC e ND sempre fora (site comercial +
adaptação pedagógica). CC BY-SA fora até Anderson aprovar share-alike.

**Áudio/vídeo humano (26/12/2026):** áudio/vídeo entregue ao aluno não é
100% gerado por IA. Vale gravação humana própria ou de terceiro com
licença comercial registrada (domínio público/CC0/CC BY/plataforma
nomeada, nunca arquivo cru vendido). Voz sintética só como molde
interno de professor ou leitura de acessibilidade acionada pelo
usuário. Inventário e troca: `docs/audios-videos-humanos-inventario.md`;
política em código: `lib/midia-humana.ts`. Os 12 áudios + 12 vídeos
sintéticos Ana/Carlos da Gramática A2 estão fora da visão do aluno até
a gravação humana substituir os arquivos.
O validador `lib/learning-image.ts` aplica a lista de permissão
(`CC0-1.0|PDM-1.0|CC-BY-\d.\d`); licença de plataforma não passa por ele.

## Registro por arquivo publicado

### Imagens do piloto — 11 diagramas SVG próprios ✅

- Arquivos: `public/imagens-aprendizagem/{th-diagrama,
  sobrevivencia-chegada, sobrevivencia-hora-preco,
  sobrevivencia-cardapio-conta, sobrevivencia-direcoes,
  sobrevivencia-hotel, sobrevivencia-resgate, a1-apresentacao,
  a1-rotina-sequencia, a1-pedido-cafe, a1-direcao-rua}.svg`
- Fonte: arquivos próprios no repo, sem arquivo externo.
- Autor/crédito: "Diagrama próprio de Anderson Palafoz, criado para o
  site", visível sob cada imagem com fonte e licença.
- Licença: `own-work` (obra própria); sem licença de terceiro inventada.
- Data de conferência: `checkedAt: 2026-12-23` em todos
  (`lib/learning-image-pilot.ts`).
- Porquê: campo `why` + `learningObjective` + `taskPrompt` obrigatórios
  por imagem (teste da remoção); placeholder honesto nunca publica
  como final. Modificações: nenhuma (diagrama criado para o site).
- Marcas/pessoas: nenhuma (diagramas esquemáticos, sem foto, sem marca).

### Openverse (API sem chave) — só candidata até ter porquê

- Adaptador `lib/apis/images.ts`: só CC0/PDM/CC BY (BY-SA fora), filtro
  `license_type=commercial,modification`; item sem autor, atribuição,
  `pageUrl` (página da obra) ou `licenseUrl` é descartado.
- Cada resultado carrega `checkedAt` (data da busca). Sem `why`
  preenchido por Anderson/professor, é candidata de revisão — o
  componente `LicensedImage` não renderiza para aluno sem `why`, e
  crédito+licença+fonte são sempre visíveis quando renderiza.
- Openverse é índice: a licença que vale é a da fonte original,
  conferida na página da obra antes de publicar qualquer arquivo.

### Pixabay (atrás de gate, desligado) ⛔ bloqueado para aluno

- Gate: `APIS_GATE_ANDERSON=aprovado` + `PIXABAY_ENABLED=true` + chave
  server-only. Sem cadastro/chave neste lote.
- Sem autor real (`user`) ou sem `pageURL`: item descartado, sem autor
  inventado. Resultado é só candidata de revisão (`reviewOnly`); a rota
  `/api/apis/images` filtra e não serve hotlink a aluno.
- Para liberar um arquivo: baixar para storage próprio e registrar
  aqui autor, página, data, porquê, modificações e arquivo local.

### Capas de livros (Gutendex/Open Library) — não servidas

- Opção zero-risco aplicada: `lib/apis/books.ts` não devolve capa
  (`coverUrl` removido). Capa pode ser obra protegida mesmo com texto
  em domínio público; só título, autor, ano, link de leitura e crédito
  da fonte. Capa nunca vira imagem de aprendizagem/adaptada.

### Áudio de dicionário — só referência, com fonte

- Pronúncia servida pela fonte (Free Dictionary API/Wiktionary na
  palavra clicável; Open Dictionary/Free Dictionary em
  `lib/apis/dictionary.ts`), com a fonte mostrada junto ao botão de
  ouvir. Não baixar nem redistribuir o arquivo.

### YouTube (fachada) ✅

- Sem thumbnail do Google; embed `youtube-nocookie.com` só após toque.
  Vídeo continua do autor/canal — registrar canal e porquê ao escolher
  cada vídeo; nunca baixar/republicar.

## Fontes nomeadas ainda SEM adaptador (não entram sem gate próprio)

Pexels, Unsplash, Freesound, Wikimedia Commons (direto), Mixkit,
Coverr: nenhum código, chave ou cadastro. Cada uma entra depois, uma a
uma, com as regras abaixo e decisão de Anderson.

| Fonte | Licença aceita | Registro obrigatório | Cautelas |
|---|---|---|---|
| Pixabay | Pixabay Content License | autor, pageURL, data, porquê, arquivo baixado local | sem hotlink permanente; marcas/pessoas: não usar de forma enganosa nem como endosso |
| Pexels | Pexels License | fotógrafo, página, data, porquê | não vender foto crua; pessoas/marcas com cautela |
| Unsplash | Unsplash License | fotógrafo, página, data, porquê | API exige hotlink + download trigger; não replicar banco |
| Freesound | só CC0 ou CC BY | autor, página do som, licença+versão, data, porquê | filtrar NC/ND na busca; BY exige crédito visível |
| Wikimedia Commons | por arquivo: PD/CC0/CC BY (BY-SA só com aprovação) | autor, página do arquivo, licença+versão+URL, data, porquê, modificações | conferir licença arquivo a arquivo; marcas/pessoas/obra retratada podem ter direitos próprios |
| Openverse | CC0/PDM/CC BY (BY-SA pendente) | autor, página da obra, licenseUrl, data, porquê | Openverse é índice: a licença vale a da fonte original |
| Mixkit/Coverr Free | licença Free de cada um | autor/página, data, porquê | limites da licença gratuita (ex.: sem redistribuir cru, restrições de marca/pessoa); conferir item a item |
