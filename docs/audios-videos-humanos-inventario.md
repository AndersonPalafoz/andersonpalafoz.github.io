# Áudios e vídeos do site — inventário, licença e troca por humano

Revisão de 26/12/2026, a pedido de Anderson: nada de áudio/vídeo
100% gerado por IA entregue ao aluno; preferir humano próprio ou de
terceiro com licença que permita vender dentro do curso, sem infringir
lei nem direitos. Política em código: `lib/midia-humana.ts`. Lições
refeitas em volta do material humano:
`lib/gramatica-a2-licoes-humanas.ts` + `docs/kit-gravacao-humana-gramatica-a2.md`.

## Inventário (repo + registros; banco/bucket fora do repo = limite honesto)

| Onde | O quê | Origem | Licença / venda | Veredito |
|---|---|---|---|---|
| Gramática A2, aulas 1–12 (aluno, curso) | 12 MP3 diálogo Ana/Carlos | Roteiro próprio, voz sintética local flite (`kal`/`slt`) | Obra própria; vender não infringe, mas é 100% sintético | **Fora da visão do aluno** desde esta revisão; substituir por gravação humana (Anderson = Carlos, segunda voz com termo = Ana). Carlos está nas 12 aulas — conferido; a aula de id 28 foi só onde Anderson ouviu primeiro |
| Gramática A2, aulas 1–12 | 12 MP4 diagrama estático + mesmo áudio | Gerado local (PIL/ffmpeg) | Obra própria | **Fora da visão do aluno**; refazer como vídeo humano (Anderson câmera + diagrama narrado + diálogo) |
| Gramática A2 | 12 PNG diagrama, 12 fichas, 12 gabaritos | Obra própria | Obra própria | Mantém: não é áudio/vídeo; ficha sem gabarito, gabarito só professor |
| Pilotos A1/ESP (só professor, molde não aprovado) | 4 MP3 + 2 MP4 flite | Roteiro próprio, voz sintética | Obra própria | Molde interno apenas; nunca aluno/venda sem gravação humana e aprovação |
| Pilotos | Ambiente de sala 20s | rcrossley via Wikimedia/PDSounds | Domínio público | Mantém: humano real, vendável |
| Pilotos ESP | Foto de entrevista no vídeo | Alan Cleaver, Wikimedia | CC BY 2.0, crédito registrado | Mantém com crédito; vídeo só sai do molde com áudio humano |
| Teste de nível, listening sem áudio, reading, palavra clicável, escrita | Voz do aparelho (`speechSynthesis`) | TTS do navegador do visitante | Sem arquivo vendido/redistribuído | Só acessibilidade acionada pelo usuário e fallback declarado; **não** substitui listening de aula — no listening da Gramática o fallback foi desligado junto do bloqueio |
| Dicionário / palavra clicável | Áudio servido pela fonte | Free Dictionary/Wiktionary | Referência com fonte, sem baixar/redistribuir | Mantém como referência; não vira material vendido |
| Aulas com material de terceiro por link/embed | Link externo ou embed oficial (`youtube-nocookie` após toque, página da fonte) | Autor/canal de terceiro | Termos/licença da fonte; sem baixar, copiar, reupar, redistribuir nem vender o arquivo | Permitido com crédito visível, licença/termos + URL, data de conferência e tarefa pedagógica junto do link; validar por `validateHumanMediaRecord` |
| Admin de aulas/cursos | `audioUrl`/`videoUrl` livres | URL digitada pelo admin | Sem campo de licença hoje | Risco: só colar URL própria ou licenciada e registrar em `docs/midia-registro.md`; campo fonte/autor/licença obrigatório é fase 2 |
| Speaking | Gravações de aluno e feedback do professor | Humano próprio | Consentimento/privacidade já tratados | Mantém: é o modelo certo |
| Banco/Drive/bucket além da Gramática | Mídia dinâmica de cursos/materiais | Não auditável pelo repo | Desconhecida | Varredura do publicado na rotina semanal; sem origem/licença = bloquear |

## Fontes humanas vendáveis (conferidas em 26/12/2026)

A licença que vale é a da página de cada arquivo, registrada item a
item (fonte, autor, licença+versão+URL, data, modificações, crédito)
antes de publicar. Resumo operacional em `HUMAN_MEDIA_SOURCES`
(`lib/midia-humana.ts`):

- **Anderson gravando** — primeira opção para diálogo/listening/vídeo
  de aula. Segunda voz só com termo de cessão/consentimento assinado,
  sem clonagem de voz nem treino de IA.
- **VOA Learning English** — texto/MP3/vídeo produzidos exclusivamente
  pela VOA são domínio público, reimpressão educacional e comercial
  com crédito a learningenglish.voanews.com. Material de agência
  (AP/Reuters) dentro da página **não** é domínio público: excluir.
- **Mozilla Common Voice** — clips CC0, uso comercial permitido; não
  identificar falantes. Serve para frase curta, não para o diálogo
  exato da aula.
- **Wikimedia Commons / Openverse** — só domínio público, CC0 ou
  CC BY por arquivo, crédito visível. NC/ND/BY-SA fora.
- **Freesound** — só CC0 ou CC BY por arquivo (ambientes/efeitos);
  CC BY-NC e Sampling+ fora de curso vendido.
- **Pexels/Pixabay/Mixkit/Coverr Free** — B-roll humano dentro de
  vídeo novo do curso com narração própria; nunca vender/redistribuir
  o clipe cru nem como banco de mídia; sem endosso de pessoa/marca.
- **LibriVox/Project Gutenberg** — leitura humana de obra em domínio
  público; sem marca Gutenberg no material vendido.

Material de terceiro também pode entrar **por link externo legal**
(página oficial ou embed oficial), sem licença de download: crédito
visível ao aluno, licença/termos e URL registrados, data de
conferência e tarefa pedagógica escrita para aquele material. O
arquivo continua na fonte — nada de baixar, copiar, reupar,
redistribuir ou vender o arquivo de terceiro. Se a fonte sair do ar
ou mudar os termos, o link é trocado ou removido.

Nenhuma dessas fontes entrega o diálogo Ana/Carlos pronto: para a
Gramática A2 a troca honesta é gravação humana do roteiro próprio.
Terceiro licenciado entra como listening/vídeo complementar novo, com
atividade, transcrição e gabarito escritos para aquele arquivo —
nunca encaixado à força na pergunta antiga.

## Lições refeitas, não só arquivo trocado

Para cada uma das 12 aulas (`lib/gramatica-a2-licoes-humanas.ts`,
derivado do catálogo para não desencontrar):

1. **Vídeo humano**: Anderson abre para a câmera → diagrama narrado
   por ele → diálogo Ana/Carlos em voz humana → fechamento com a tarefa.
2. **Listening em etapas**: pré-escuta com o diagrama → gist sem
   pausar → detalhe com as 3 perguntas → transcrição revelada só
   depois da tentativa, marcando a frase que prova cada resposta.
3. **Shadowing** das 6 falas na gravação humana antes do speaking livre.
4. **Transcrição = diálogo gravado**, palavra por palavra; **gabarito**
   com evidência conferida contra a transcrição por teste automatizado
   nas 12 aulas. Ficha do aluno sem gabarito; gabarito do professor com
   a mesma transcrição e as mesmas respostas.

Enquanto a gravação não existe: áudio/vídeo sintéticos fora da visão
do aluno (admin continua vendo para comparar/substituir), sem TTS do
aparelho fingindo listening. A aula segue com imagem, texto,
atividades e materiais.

## Para voltar ao ar

1. Gravar pelo kit (`docs/kit-gravacao-humana-gramatica-a2.md`).
2. Subir os arquivos humanos nos mesmos objectPath
   `gramatica-a2/audio/aula-NN.mp3` / `gramatica-a2/video/aula-NN.mp4`
   (ou sufixo `-humano` + atualizar a referência da aula).
3. Atualizar `lib/gramatica-a2-registro-midia.json`: fonte gravação
   humana, autor(es), licença own-work/termo, data, bytes, sha256.
4. Retirar o caminho de `isPendingHumanReplacement` e retestar como
   aluno: listening toca, transcrição/gabarito não vazam antes da
   tentativa, vídeo humano abre no A14.
