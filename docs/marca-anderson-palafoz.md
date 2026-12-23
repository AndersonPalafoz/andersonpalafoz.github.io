# Marca Anderson Palafoz — Professor de Inglês

Documento da marca para site, materiais, certificado, redes sociais e WhatsApp.
Atualizado em 23/12/2026 a partir dos arquivos reais do repositório
(`lib/brand-assets.ts`, `lib/brand-data/`, `app/globals.css`,
`tailwind.config.ts`), da logo aprovada em 22/12/2026
(`~/workspace/logo-refazer-bonita-20261222/`) e dos relatórios de
23/12/2026. Dimensões, margens e contrastes abaixo foram **medidos/calculados
dos arquivos**, não estimados de memória.

> **O nome da marca é Anderson Palafoz — Professor de Inglês.**
> Nunca usar "AndersonEdu" como nome da marca (foi exploração antiga de
> rebranding, descartada pelo Anderson em 20/12/2026). O endereço do site é
> só endereço: https://andersonpalafoz.vercel.app
> Sem cara de escola: é o professor, não uma instituição.

---

## 1. A logo aprovada

Desenho aprovado pelo Anderson em 22/12/2026 (pacote principal + compacta +
ícone). O desenho é:

- **AP dinâmico e inclinado** (não blocado), com separação diagonal branca;
- **A em azul-marinho**, **P em vermelho profundo**;
- **balão de fala** em espaço negativo dentro do P, com três pontos;
- **livro aberto** largo por baixo, páginas curvas, sensação de movimento;
- nome ao lado: "ANDERSON" em azul-marinho, "PALAFOZ" em vermelho, e
  "PROFESSOR DE INGLÊS" em letras espaçadas abaixo.

**Regra dura:** qualquer variação mantém **exatamente o desenho aprovado**.
Não redesenhar, não "melhorar", não gerar versão nova por IA, não acrescentar
filete, divisão, moldura, sombra ou elemento novo. Variação diferente do
aprovado é rejeição anunciada — já aconteceu com logo e com fundos em
22/12/2026.

### Ressalva medida nos arquivos atuais (decisão do Anderson)

Os PNG v3 hoje no site (principal/horizontal e compacta) contêm um **filete
vertical** separando o símbolo do nome e dois filetes curtos ao lado de
"PROFESSOR DE INGLÊS". Isso convive com a regra "variações sem
filete/divisão". Este documento **não** resolve a divergência: registra que
o arquivo em uso tem os filetes e que nenhuma variação nova deve ganhar
filete/divisão além do que já está no arquivo aprovado. Se o Anderson quiser
os filetes removidos, é uma refação sobre a base aprovada, com aprovação
visual dele antes de aplicar — não um retoque silencioso.

---

## 2. Variações oficiais e arquivos

As imagens ficam codificadas em texto (base64) em `lib/brand-data/` e são
servidas como PNG/ICO por `/api/brand/...`, porque o conector de publicação
só aceita arquivos UTF-8. O mapa oficial de nomes está em
`lib/brand-assets.ts` (`BRAND_ASSETS` / `BRAND_LOGO_OPTIONS`). URLs antigas
v2 de horizontal/compacta/principal/ícone azul/favicon/apple-touch servem o
desenho v3 (alias em `app/api/brand/[asset]/route.ts` e rewrites em
`next.config.ts`).

Medições reais de 23/12/2026 (decodificando `lib/brand-data/*.ts`):

| Variação | Arquivo fonte | URL no site | Dimensão | Fundo | Uso |
|---|---|---|---|---|---|
| Principal / horizontal v3 | `logo-principal-v3.ts` e `logo-horizontal-v3.ts` | `/api/brand/logo-principal-v3.png` · `/api/brand/logo-horizontal-v3.png` | 1024×335 | Transparente (62,9% alpha; cantos alpha 0) | Uso padrão em fundo claro: capa, apresentações, rodapé claro, PDF |
| Compacta v3 | `logo-compacta-v3.ts` | `/api/brand/logo-compacta-v3.png` | 820×200 | Transparente (69,2% alpha) | Cabeçalho do site e faixas horizontais baixas |
| Ícone azul v3 | `logo-icone-azul-v3.ts` | `/api/brand/logo-icone-azul-v3.png` | 528×493 | Tile azul-marinho, cantos transparentes | Avatar, selo, celular, fundo escuro |
| Favicon v3 | `favicon-v3.ts` (+ `favicon-v3-ico.ts`) | `/api/brand/favicon-v3.png` · `/api/brand/favicon-v3.ico` | 512×512 (ICO 64×64) | Tile azul-marinho, cantos alpha | Favicon do site |
| Apple touch icon v3 | `apple-touch-icon-v3.ts` | `/api/brand/apple-touch-icon-v3.png` | 180×180 | Opaco (RGB) | Ícone iOS/tela inicial |
| Branca em fundo vermelho v2 | `logo-fundo-vermelho-v2.ts` | `/api/brand/logo-fundo-vermelho-v2.png` | 1400×469 | Vermelho opaco, logo branca | Capa/banner/rodapé vermelho |
| Símbolo em fundo vermelho v2 | `logo-simbolo-fundo-vermelho-v2.ts` | `/api/brand/logo-simbolo-fundo-vermelho-v2.png` | 647×450 | Vermelho opaco, símbolo branco | Selo/banner vermelho sem texto |
| Ícone P branco em vermelho v2 | `logo-icone-p-branco-vermelho-v2.ts` | `/api/brand/logo-icone-p-branco-vermelho-v2.png` | 657×612 | Tile vermelho opaco | Favicon/avatar alternativo |
| Favicon P branco em vermelho v2 | `favicon-p-branco-vermelho-v2.ts` (+ `.ico`) | `/api/brand/favicon-p-branco-vermelho-v2.png` | 512×512 (ICO 64×64) | Vermelho opaco | Favicon alternativo |
| Ícone vermelho v2 | `logo-icone-vermelho-v2.ts` | `/api/brand/logo-icone-vermelho-v2.png` | 657×612 | Tile vermelho opaco | Opção de marca (não é logo principal de tela alguma) |
| Monocromática v2 | `logo-monocromatica-v2.ts` | `/api/brand/logo-monocromatica-v2.png` | 1400×469 | Branco opaco, desenho em cinza/preto | Documento e impresso em escala de cinza |

Fatos medidos que importam:

- **Principal e horizontal v3 são o mesmo arquivo** (hash idêntico,
  1024×335, composição horizontal). Não existe hoje uma versão vertical
  distinta, embora `BRAND_ASSETS.vertical` aponte para a principal. Não
  inventar uma vertical empilhando pedaços: se precisar, produzir e aprovar.
- As v2 (fundo vermelho, monocromática, ícones vermelhos) são **opacas**
  (sem transparência) e intencionais: são as versões claras aprovadas para
  fundo forte. Nenhuma tela usa v2 como logo principal.
- Não há SVG/vetor oficial. A fonte é raster aprovado; não vetorizar por
  conta própria nem redesenhar em vetor sem aprovação do desenho final.
- Originais de apresentação da aprovação (22/12/2026), fora do repo:
  `~/workspace/logo-refazer-bonita-20261222/` — `folha-logo-bonita.png`
  (1600×2000), `logo-principal-bonita.png` (1511×506),
  `logo-compacta-bonita.png` (1478×373), `logo-icone-bonita.png`
  (706×668), todos RGB opacos sobre branco. Servem como referência do
  desenho aprovado, **não** como arquivo de aplicação (para aplicar, usar
  as v3 transparentes / v2 de fundo do site).

---

## 3. Recorte, transparência, respiro e tamanho mínimo

### Recorte e margens internas (medidas)

- **Principal/horizontal v3 (1024×335):** o desenho ocupa 1000×310 px;
  margem interna transparente de 12 px (esquerda/direita/base) e 13 px
  (topo), ou seja, só ~1,2% da largura. O arquivo já vem justo.
- **Compacta v3 (820×200):** margem transparente uniforme de ~10 px ao redor do desenho (recorte revisado em 23/12/2026; antes tocava as bordas)
  (bbox de alpha = arquivo inteiro; mesmo com alpha > 128 sobra 1 px).
  Todo o respiro tem que vir do layout — nunca encostar a compacta em
  borda, texto ou botão.
- **Ícone azul v3 (528×493):** margem transparente de ~9 px; cantos
  arredondados são transparentes (3,0% do arquivo). Não recortar os cantos
  nem pôr fundo atrás achando que é transparente por dentro: o tile é o
  fundo.
- **Favicon v3 (512×512):** tile com margem segura de 21 px nas laterais e
  37 px em cima/embaixo (desenho ocupa 91,8% da largura), cantos alpha.
  Manter esse enquadramento: é o que garante leitura em 16 px sem
  triângulo branco opaco em interface escura.
- **V2 opacas:** desenho sangra até a borda do fundo colorido/branco.
  Usar como bloco inteiro; não recortar "só a logo" de dentro delas.

### Transparência

- Principal, compacta, ícone azul e favicon v3 têm **transparência de
  verdade** (alpha real, balão e páginas internas preservados). Podem ir
  sobre branco, canvas claro e foto clara sem caixa branca atrás.
- Se aparecer retângulo branco em volta da logo, o arquivo errado foi usado
  (provavelmente um dos `-bonita.png` opacos ou uma v2). Trocar pelo v3.
- Nunca "remover fundo" de novo por cima do v3, nem achatar sobre branco
  para depois recortar: isso come a borda do desenho e o balão.

### Área de respiro (recomendação derivada das medidas)

Como a margem interna dos arquivos é mínima ou zero, o respiro é
responsabilidade de quem aplica:

- Principal/compacta: deixar livre, em todos os lados, pelo menos **10% da
  altura exibida** da logo (ex.: logo exibida com 60 px de altura → 6 px
  livres no mínimo; em capa/apresentação, usar bem mais).
- Ícone/avatar: pelo menos **12,5% do lado** livre ao redor do tile.
- Nada de texto, botão, borda ou outra imagem dentro do respiro.

### Tamanho mínimo (recomendação de legibilidade)

O limite é a linha "PROFESSOR DE INGLÊS", a menor da logo:

- **Principal/horizontal:** mínimo **180 px** de largura em tela
  (≈ 45 mm em impresso). Abaixo disso, usar o ícone.
- **Compacta:** mínimo **140 px** de largura. Ressalva: o cabeçalho atual
  do site exibe 104 px abaixo de 380 px de tela (para caber a 320 px);
  nessa largura a linha pequena vira textura — aceito no header por
  necessidade, não é padrão para material novo.
- **Ícone:** mínimo **24 px**; favicon trabalha em 16 px justamente porque
  é só o símbolo sobre tile, sem texto.
- Nunca ampliar além da resolução do arquivo em peça grande: principal tem
  1024 px de largura; para banner/impresso grande, pedir arquivo maior em
  vez de esticar e borrar.

---

## 4. Fundos: onde cada versão pode e não pode ir

| Fundo | Versão certa | Proibido |
|---|---|---|
| Branco / claro (`#FFFFFF`, canvas `#F4F6FA`) | Principal/horizontal ou compacta v3 transparente; monocromática só se a peça for cinza | Versões de fundo vermelho recortadas; logo com caixa branca sobre canvas (use a transparente) |
| Azul-marinho / escuro (`#0B1F3A`, `#111827`) | Ícone azul v3 (tile) ou símbolo claro aprovado | **Principal/compacta colorida direto sobre escuro** — o "ANDERSON" azul-marinho e o A somem (ver folha visual). Não clarear a logo por conta própria |
| Vermelho da marca (`#B5121B`) | Branca em fundo vermelho v2 (bloco opaco inteiro) ou símbolo fundo vermelho v2 | Principal colorida sobre vermelho (o P some no fundo); texto escuro sobre vermelho (ver contraste) |
| Foto / fundo movimentado | Ícone em tile (azul ou vermelho) como selo, com respiro | Logo transparente solta sobre foto sem contraste garantido atrás do texto |
| Impresso preto e branco / fotocópia | Monocromática v2 | Principal colorida convertida na hora pela impressora sem conferir o cinza do vermelho |

Regra geral: **não inventar versão clara/escura nova**. Se o fundo pede uma
versão que não existe na tabela da seção 2, trocar o fundo ou usar o ícone
em tile — e, se for caso recorrente, produzir a variação e aprovar com o
Anderson antes de usar.

---

## 5. Paleta

Vermelho com azul-marinho remete a inglês; vermelho é a cor favorita do
Anderson e a cor de ação. A logo é gradiente: a mediana medida dos pixels
saturados do desenho aprovado é azul `#011337` e vermelho `#A1030E`
(percentil 90 do vermelho: `#BA101A`). Para interface e material, usar os
hex fixos abaixo — não amostrar cor da logo a cada peça.

| Cor | Hex | Papel | Contraste sobre branco | Branco sobre ela |
|---|---|---|---|---|
| Vermelho da marca | `#B5121B` | Primário/ação, botão, destaque, P da logo | 6,85:1 ✓ AA | 6,85:1 ✓ AA |
| Vermelho profundo | `#8F0E15` | Hover, sombra do P, texto vermelho pequeno | 9,37:1 ✓ AAA | 9,37:1 |
| Vermelho de título (Tailwind `brand-700`) | `#A81E1E` | Título/hover em alguns contextos do site | 7,32:1 ✓ AAA | 7,32:1 |
| Azul-marinho | `#0B1F3A` | Estrutura, A da logo, sidebar, fundo escuro da marca | 16,52:1 ✓ AAA | 16,52:1 |
| Azul da logo (mediana) | `#011337` | Só referência do desenho; não usar como fundo de interface (vira preto) | 18,27:1 | 18,27:1 |
| Azul de apoio/info | `#12325E` | Info, foco, secundário claro | 12,78:1 ✓ AAA | 12,78:1 |
| Texto | `#14213D` | Corpo e títulos | 15,97:1 ✓ AAA | — |
| Texto secundário | `#595959` | Muted, legenda, apoio | 7,00:1 ✓ AAA | — |
| Canvas | `#F4F6FA` | Fundo de página/seção clara | — | texto `#14213D` sobre ele: 14,76:1 |
| Vermelho clarinho | `#FDECEC` | Fundo de selo/aviso leve | — | texto `#14213D` sobre ele: 13,99:1 |
| Sucesso | `#166534` | Confirmação (uso funcional) | 7,13:1 ✓ AAA | 7,13:1 |
| Aviso | `#92400E` | Alerta (uso funcional) | 7,09:1 ✓ AAA | 7,09:1 |
| Vermelho claro p/ fundo escuro | `#FCA5A5` | Só texto/ícone sobre escuro (sobre `#111827`: 9,35:1); botão continua `#B5121B` com branco | 1,90:1 ✗ nunca sobre branco | — |

Contrastes calculados pela fórmula WCAG 2.x em 23/12/2026. Combinações
que **falham** e já causaram problema real:

- Título escuro `#333333` sobre vermelho `#B5121B` = **1,85:1** — foi a
  causa do contraste ruim da faixa vermelha da home. Sobre vermelho, texto
  é **branco** (6,85:1).
- Vermelho `#B5121B` sobre azul-marinho `#0B1F3A` = 2,41:1 — não usar
  vermelho como texto/ícone sobre navy; usar branco ou `#FCA5A5`.
- Azul-marinho sobre vermelho = 2,41:1 — idem, proibido.
- `#FCA5A5`/`#EF9E9E` sobre branco (1,90:1 / 2,09:1) — proibido para texto.

Outras regras de cor:

- **Sem dourado** em documentos e materiais (dourado só aparece em
  estrela/chama de avaliação no site). Sem creme/bege como fundo da marca:
  fundo é branco/canvas.
- Azul `#2563EB` (escala `info` do Tailwind) só onde o significado é
  "informação" — nunca cor de destaque ou fundo de seção.
- No site, os tokens vivem em `app/globals.css` (`--brand-600: #B5121B`,
  `--navy-900: #0B1F3A`, `--ink-950: #0B1F3A`, `--canvas: #F4F6FA` etc.) e
  a escala `brand` em `tailwind.config.ts`. Material novo usa os hex desta
  tabela, não cor "parecida" de paleta genérica.
- Ressalva: o comentário no topo de `app/globals.css` ainda diz "sem navy",
  de uma direção anterior; os tokens e a logo atual usam azul-marinho como
  estrutura. Vale a tabela acima.

---

## 6. Tipografia

- **Fonte única: Arial** (fallback Helvetica, sans-serif). Nada de fonte
  serifada decorativa, fonte "de escola" ou fonte da moda em peça da marca.
- **Títulos: Arial Bold Italic** (negrito itálico). No site: h1 48 px/800,
  h2 36 px/700, h3 28 px/600, h4 24 px/600, sempre itálicos
  (`app/globals.css`).
- **Corpo: 18–22 px/pt, nunca abaixo de 16.** No site, corpo é 18 px
  (1,125 rem), parágrafo 18 px com linha 1,6, e o Tailwind trava
  `xs`/`sm` em 1 rem (16 px) como piso. Em slide e material impresso do
  aluno vale o mesmo piso: instrução e resposta legíveis de longe, sem
  texto miúdo.
- Botões, rótulos e navegação também em Arial; caixa alta só em selo curto
  e na linha "PROFESSOR DE INGLÊS" da logo — não gritar em título inteiro
  fora da logo.
- A folha visual da marca foi renderizada com Liberation Sans (clone
  métrico da Arial no Linux); em peça final, usar Arial de verdade onde
  houver.

---

## 7. Voz e texto

- **Português brasileiro direto e completo**: dizer o que é, para quem, como
  funciona e o próximo passo. Sem frase vaga, sem promessa de fluência, sem
  número inventado (alunos, anos, aprovação).
- Frase de bio aprovada: **"Quer ser meu aluno? Fale comigo!"** — é a voz
  dele nas redes; pode abrir bio, capa e chamada para contato.
- Contato oficial: **WhatsApp 71 99122-2257**
  (`https://wa.me/5571991222257`). Nenhum outro número em peça da marca.
- Preço só onde preço é o assunto (página de planos e conversa de venda);
  home e peça institucional não exibem valores. Valores vigentes ficam na
  página de planos — documento de marca não congela preço.
- Nada de depoimento, foto, assinatura ou vídeo inventados ou de banco de
  imagem fingindo ser ele/aluno. Sem o material real aprovado, a peça vai
  sem — ou espera (ver pendências).
- Jogos das filhas, família e vida pessoal ficam **fora** do site e dos
  materiais de aluno: nada de nome das filhas, Bienal ou jogo bíblico em
  peça comercial. No máximo, o método pode ser descrito ("aprenda
  brincando") sem nomear/linkar os jogos.
- Dados sensíveis fora: nascimento, endereço/bairro, documentos e família
  não entram em site, material ou rede social. Só fato profissional
  verificável.

---

## 8. Aplicações

### Site (https://andersonpalafoz.vercel.app)

- Cabeçalho: compacta v3 transparente sobre fundo claro; rodapé claro:
  principal/compacta; rodapé/faixa vermelha: texto branco e, se for logo,
  a branca em fundo vermelho como bloco — nunca a colorida sobre vermelho.
- Favicon: `favicon-v3` (tile azul-marinho, cantos alpha); alternativa
  aprovada: P branco em vermelho. Apple touch: v3 180×180.
- Fundo branco/canvas, vermelho `#B5121B` de ação, azul-marinho de
  estrutura (sidebar interna), títulos Arial Bold Italic, corpo ≥ 16 px,
  contraste AA no mínimo em tudo (ver tabela da seção 5).
- Capas de materiais: editoriais, tipografia forte itálica em
  vermelho/azul-marinho/branco, selo nível·páginas·PDF, sem ilustração
  genérica com cara de IA, sem rosto inventado, sem texto miúdo.

### Materiais de aula (slides, PDF, impresso)

- Logo principal v3 transparente no canto/capa sobre branco; compacta em
  cabeçalho de página; monocromática quando a impressão for cinza.
- Fundo branco, vermelho fixo `#B5121B`, títulos Arial Bold Italic, corpo
  18–22 pt (nunca < 16), instrução numerada e resposta logo após a
  atividade, sem pista que entregue a resposta.
- Imagem em material tem que ajudar a ensinar (não decorativa) e poder dar
  zoom; material do aluno não duplica o livro que ele já tem.

### Certificado

- Logo oficial (principal v3) no certificado gerado na conclusão do curso;
  paleta e Arial da marca, sem dourado.
- **Assinatura: pendente do Anderson.** Nenhuma assinatura apresentada foi
  aprovada e a que estava no Drive não é dele — não usar. Enquanto ele não
  mandar a definitiva, certificado sai sem assinatura desenhada/inventada
  (nome impresso), nunca com rabisco gerado.

### Redes sociais

- Avatar: ícone azul v3 (padrão) ou P branco em vermelho (alternativa
  aprovada). Capa/banner: principal sobre claro ou branca em fundo
  vermelho, com respiro.
- Bio na voz dele, com a frase "Quer ser meu aluno? Fale comigo!" e o
  WhatsApp 71 99122-2257 como contato. Sem depoimento/número inventado,
  sem família/jogos das filhas como conteúdo comercial.

### WhatsApp

- Número único **71 99122-2257**, WhatsApp Business gratuito (sem API paga,
  sem automação que responda em nome dele sem aprovação).
- Foto de perfil: ícone da marca (azul) ou foto real aprovada por ele —
  não inventar. Textos prontos de saudação/ausência/respostas rápidas em
  `docs/whatsapp-business-gratuito.md`; preço não vai no texto fixo (fica
  na página de planos), experimental é online e curta (~30 min), terças e
  sábados sem aula particular.

---

## 9. O que nunca fazer

1. Chamar a marca de "AndersonEdu" ou tratar o site como escola/instituição.
2. Redesenhar, gerar por IA, vetorizar por conta própria ou "melhorar" a
   logo; acrescentar filete, divisão, moldura, sombra, brilho ou elemento.
3. Esticar, achatar, girar, recortar pedaço ou mudar a proporção da logo.
4. Trocar as cores da logo (A azul-marinho, P vermelho) ou aplicar filtro.
5. Usar principal/compacta colorida sobre fundo escuro ou vermelho sem a
   variante de contorno branco seguindo o desenho (só fundo escuro).
6. Usar arquivo opaco sobre fundo de outra cor gerando caixa branca/vermelha
   em volta (trocar pela versão transparente ou pelo bloco certo).
7. Pôr texto/botão dentro da área de respiro ou encostar a compacta na borda.
8. Usar a logo abaixo do tamanho mínimo em vez de trocar pelo ícone.
9. Texto abaixo de 16 px/pt, título fora de Arial Bold Italic, fonte
   decorativa, dourado em documento, fundo creme/bege.
10. Inventar assinatura, foto, depoimento, vídeo, número de alunos ou
    promessa de resultado.
11. Expor família, filhas, jogos das meninas ou dado sensível em peça da
    marca.
12. Publicar número de telefone diferente de 71 99122-2257, ou preço fora
    da página de planos/conversa de venda.
13. Responder aluno automaticamente em nome do Anderson sem aprovação dele,
    ou contratar serviço pago de marca/WhatsApp/e-mail sem ele pedir
    (tudo grátis é a regra atual).

---

## 10. Arquivos e links

- Mapa oficial no código: `lib/brand-assets.ts`; imagens codificadas em
  `lib/brand-data/`; servidas em `/api/brand/<arquivo>` no site
  https://andersonpalafoz.vercel.app (ex.:
  `/api/brand/logo-principal-v3.png`, `/api/brand/logo-compacta-v3.png`,
  `/api/brand/logo-icone-azul-v3.png`, `/api/brand/favicon-v3.png`).
- Tokens de cor/tipografia: `app/globals.css` e `tailwind.config.ts`.
- Textos de WhatsApp Business: `docs/whatsapp-business-gratuito.md`.
- Originais da aprovação (22/12/2026):
  `~/workspace/logo-refazer-bonita-20261222/` (folha + principal + compacta
  + ícone `-bonita.png`, opacos, só referência).
- Folha visual desta documentação (logos reais sobre claro/escuro/vermelho,
  paleta, tipografia): `folha-marca.png` gerada junto com este documento em
  `~/workspace/site-continuar2-20261223/marca/` (com PNG decodificados em
  `png/` e medições em `medicoes.json`).

## 11. Pendências do Anderson

Estas peças só existem quando ele mandar/aprovar — não substituir por
invenção:

- **Assinatura definitiva** do certificado (ele disse que depois manda;
  nenhuma apresentada foi aprovada).
- **Foto definitiva** dele para site/redes.
- **Depoimentos reais** de alunos, com autorização.
- **Vídeo** de apresentação, se quiser.
- LinkedIn confirmado por Anderson em 23/12/2026: https://www.linkedin.com/in/andersonpalafoz/ (rodapé, schema, Sobre). Confirmar **Perfil Google** antes de linkar como oficial.
- Decidir a ressalva dos **filetes** nos arquivos v3 (seção 1) e se quer
  uma **versão vertical** de verdade e/ou **arquivo maior/vetor aprovado**
  para impresso grande — hoje a principal é 1024 px e não há SVG oficial.
- Configurar o **WhatsApp Business** no aparelho com os textos de
  `docs/whatsapp-business-gratuito.md` e a foto/ícone de perfil.
