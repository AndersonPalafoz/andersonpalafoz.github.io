// Artigo editorial fixo do blog de Anderson Palafoz (publicado junto ao código,
// visível em /blog e em /blog/[slug] via /api/articles).
// Revisado em 23/12/2026 na voz do Anderson: cena de sala, regra curta,
// exercício com gabarito e CTA sem promessa. Se existir linha no banco com o
// mesmo slug, ela prevalece na leitura — a migração
// drizzle/migrations/0093_artigo_past_simple_revisado.sql atualiza essa linha
// de forma idempotente (só UPDATE pelo slug, sem apagar nem duplicar post).

export const STATIC_ARTICLES = [
  {
    id: 20261214,
    title: "Past simple: conte sua história em inglês em 10 verbos",
    slug: "past-simple-conte-sua-historia",
    content: `Em sala, a cena se repete: o aluno quer contar o fim de semana, começa bem — “Yesterday I...” — e trava. Não é falta de vocabulário. Ele sabe *go*, sabe *eat*, sabe *see*. O que falta é a forma do passado na ponta da língua, sem parar para traduzir na cabeça.

É por isso que eu não começo o past simple com a lista de cem verbos irregulares. Começo com dez. São os que aparecem quando você conta ontem, a viagem, o almoço de domingo. Dominando esses dez em frases suas, você já conta a maior parte do seu dia. O resto a gente amplia depois, com calma.

## Primeiro, os regulares: verbo + -ed

A maioria dos verbos em inglês forma o passado com \`-ed\`, e a forma é a mesma para todo mundo — I, you, he, she, we, they:

- walk → **walked** — *We walked to the beach.*
- play → **played** — *The kids played all afternoon.*
- watch → **watched** — *I watched the game with my father.*
- work → **worked** — *She worked until late yesterday.*

Sem pegadinha de conjugação. Se o verbo é regular, colou \`-ed\`, contou a história.

## Os 10 irregulares que resolvem o seu dia

Estes não aceitam \`-ed\`. Não adianta procurar lógica: é memorizar — mas memorizar dentro de frase, do seu jeito, não em lista solta.

| Presente | Passado | Exemplo |
|----------|---------|---------|
| go | **went** | Last Sunday I **went** to Porto da Barra. |
| see | **saw** | I **saw** the sunset at Farol da Barra. |
| eat | **ate** | We **ate** acarajé in Rio Vermelho. |
| buy | **bought** | She **bought** a dress at the market. |
| take | **took** | He **took** the bus to the Pelourinho. |
| come | **came** | My cousin **came** from São Paulo. |
| meet | **met** | I **met** an old friend at Campo Grande. |
| write | **wrote** | She **wrote** a message to her grandmother. |
| read | **read** (lê-se “red”) | I **read** a book about Bahia. |
| have | **had** | We **had** a great time at the beach. |

Repare no *read*: escreve igual no presente e no passado, mas a pronúncia muda. No passado, lê-se “red”, como a cor. É o tipo de detalhe que só aparece quando você fala a frase em voz alta — então fale.

Um exercício simples que passo para os meus alunos: pegue três verbos da tabela e monte frases verdadeiras sobre a sua semana. “Yesterday I **ate** feijoada” gruda na memória. “eat–ate” solto, não.

## O erro que mais corrijo: “Did you went?”

Se eu tivesse que apostar em um erro, seria este. A frase certa é **“Did you go?”**.

O motivo é simples: o \`did\` já carrega o passado, então o verbo principal volta para a forma do presente. Vale igual para a negativa: não é *“I didn't went”*, é **“I didn't go”**.

Guarde assim, do jeito que falo em sala: **did + verbo no presente, sempre.** Quem fixa isso para de tropeçar na pergunta e na negativa, que é onde a conversa costuma travar.

## Treine agora: 6 frases

Complete com o passado do verbo entre parênteses. Escreva à mão ou no bloco de notas, sem consultar a tabela na primeira tentativa:

1. Yesterday I ______ (go) to the market with my mother.
2. We ______ (eat) moqueca and ______ (have) a great time.
3. She ______ (buy) a new notebook for the course.
4. ______ you ______ (see) the game last night?
5. He ______ (take) the bus and ______ (come) home late.
6. I didn't ______ (meet) my friend yesterday.

**Gabarito:** 1. went · 2. ate / had · 3. bought · 4. Did / see · 5. took / came · 6. meet.

Errou alguma? Volte na tabela, monte uma frase sua com aquele verbo e fale em voz alta duas vezes. É assim que fixa: usando, não relendo.

## Seu fim de semana em 5 frases

Agora o desafio que deixo para a turma: conte o seu último fim de semana em cinco frases, usando os verbos daqui. Um modelo, para você adaptar:

1. On Saturday I **went** to the Pelourinho.
2. I **took** beautiful photos.
3. I **met** my friend Lucas.
4. We **ate** moqueca and **had** fun.
5. I **came** home tired but happy.

Cinco frases, dois minutos, com a sua vida de verdade. Quem faz isso toda semana para de “estudar o passado” e começa a contar história — que é o objetivo desde o início.

## Quer continuar treinando?

Preparei o **Workbook Past Simple: conte sua história em inglês** (nível A1–A2), que está na [página de materiais](/materiais): teoria curta, 20 verbos essenciais, seis exercícios, uma leitura sobre um dia em Salvador e gabarito completo para você corrigir sozinho, no seu ritmo.

E se você quer treinar falando, com correção na hora, [agende uma aula experimental](/aula-experimental) e a gente conversa sobre o seu objetivo — sem compromisso de fechar pacote. Quer ser meu aluno? Fale comigo.`,
    category: "Gramática prática",
    level: "A1-A2",
    readingTime: 5,
    published: new Date("2026-12-14T12:33:00.000Z"),
    createdAt: new Date("2026-12-14T12:33:00.000Z"),
    updatedAt: new Date("2026-12-23T12:00:00.000Z"),
    deletedAt: null,
  },
  {
    id: 20261226,
    title: "Classroom commands: comandos de sala de aula em inglês",
    slug: "classroom-commands-comandos-sala-de-aula-ingles",
    content: `Classroom commands são os comandos de sala de aula em inglês: "open your book", "listen and repeat", "work in pairs" e as frases que você usa para pedir ajuda sem travar.

Nas minhas aulas, a instrução vem em inglês desde o começo. Não é para dificultar. É porque entender "open your book" na hora, sem traduzir palavra por palavra, já é inglês funcionando. O aluno ouve, olha para o livro, abre na página certa e percebe que entendeu. Essa pequena vitória conta.

![Balões de fala com os comandos "Open your book", "Listen and repeat", "Work in pairs" e "Can you repeat, please?" ao lado de um livro aberto](/imagens-aprendizagem/classroom-commands.svg)

*Imagem de apoio: diagrama original de Anderson Palafoz, obra própria. Use os balões como cartões de memória: leia, fale em voz alta e faça a ação.*

## Para começar a aula

O professor costuma abrir a aula com frases curtas. Você não precisa responder com um discurso; muitas vezes, só fazer a ação já mostra que entendeu.

| Em inglês | O que você faz |
|---|---|
| **Good morning, everyone.** | Bom dia, pessoal. |
| **Sit down, please.** | Sente-se, por favor. |
| **Open your book to page ten.** | Abra o livro na página dez. |
| **Look at the board.** | Olhe para o quadro. |
| **Listen carefully.** | Escute com atenção. |
| **Repeat after me.** | Repita depois de mim. |
| **Read the question.** | Leia a pergunta. |
| **Answer in English.** | Responda em inglês. |

Repare em **page ten**. Em inglês, a gente diz "page ten", não "page number ten" na conversa comum. E **board** pode ser quadro branco, quadro-negro ou a tela compartilhada numa aula online. O contexto resolve.

## Durante a atividade

Quando a tarefa começa, os comandos ficam ainda mais práticos. Eles aparecem em curso de inglês, em treinamento no trabalho, numa reunião online e até num vídeo de exercícios em casa.

| Em inglês | Uso no dia a dia |
|---|---|
| **Work in pairs.** | Trabalhe em dupla. |
| **Work in groups of three.** | Trabalhe em grupos de três. |
| **Ask your partner.** | Pergunte ao seu colega de dupla. |
| **Take turns.** | Revezem. Um fala, depois o outro. |
| **Write your answer.** | Escreva sua resposta. |
| **Check your answers.** | Confira suas respostas. |
| **You have five minutes.** | Você tem cinco minutos. |
| **Time is up.** | O tempo acabou. |
| **Hand in your homework.** | Entregue a tarefa de casa. |
| **Raise your hand.** | Levante a mão. |

**Take turns** merece atenção porque não é só comando de escola. Pai e mãe usam com criança, colegas usam para dividir uma tarefa e você pode usar num jogo: "Let's take turns." Vamos revezar.

## Frases do aluno: pedir ajuda também é participar

Muita gente acha que participar é só responder certo. Não é. Pedir repetição, confirmar uma palavra e dizer que ainda não terminou também mantém a conversa andando.

- **Sorry, I don't understand.** Desculpe, não entendi.
- **Can you repeat that, please?** Você pode repetir, por favor?
- **Can you speak more slowly, please?** Você pode falar mais devagar, por favor?
- **What does "partner" mean?** O que significa "partner"?
- **How do you say "caderno" in English?** Como se diz "caderno" em inglês?
- **Can I work with Ana?** Posso trabalhar com Ana?
- **I finished.** Terminei.
- **I'm not finished yet.** Ainda não terminei.
- **Can I go to the bathroom?** Posso ir ao banheiro?

Guarde **yet** em "I'm not finished yet". Ele carrega a ideia de "ainda" sem você precisar montar uma frase longa. É o tipo de palavra pequena que muda a conversa.

## A gramática por trás do comando

Classroom command usa o imperativo, a forma direta do verbo: **open**, **listen**, **write**, **check**. Não entra sujeito porque a pessoa que vai agir já está clara na situação.

Para negar, entra **don't** antes do verbo:

- **Don't open your book yet.** Ainda não abra o livro.
- **Don't write now. Listen first.** Não escreva agora. Escute primeiro.

**Please** suaviza. **Let's** convida o grupo inteiro, incluindo quem fala: **Let's check the answers.** Vamos conferir as respostas.

Fora da sala, a mesma estrutura resolve muita coisa: "Click here", "Send me the file", "Wait a minute", "Call me later". Quem reconhece o imperativo para de procurar sujeito escondido em toda frase curta.

## Inglês global: a mesma aula, palavras diferentes

Inglês não pertence a um país só. Na sala de aula, você pode ouvir formas diferentes para a mesma coisa, e nenhuma delas precisa virar motivo de vergonha. O ponto é reconhecer, escolher uma forma com consistência e ser entendido.

| Você pode ouvir | Também pode ouvir | O que significa |
|---|---|---|
| **hand in** your homework | **turn in** your homework | entregar a tarefa |
| **rubber** | **eraser** | borracha |
| **timetable** | **schedule** | horário, grade de horários |
| **lesson** | **class** | aula |
| **exercise book** | **notebook** | caderno de exercícios |
| **mark** the homework | **grade** the homework | corrigir e dar nota |
| **maths** | **math** | matemática |
| **queue** | **line** | fila |
| **toilet** | **bathroom / restroom** | banheiro |

Algumas formas aparecem mais no Reino Unido, outras mais nos Estados Unidos, e muita gente mistura porque aprendeu com professores, vídeos e colegas de lugares diferentes. Isso é inglês global de verdade.

E o seu inglês brasileiro entra nessa conversa com dignidade. Se você diz **"Teacher, can you repeat that, please?"** com sotaque brasileiro e a pessoa entende, a frase cumpriu o papel. Pronúncia boa, para mim, é pronúncia inteligível. Não é apagar de onde você veio.

Um contraste útil: **"Can I go to the bathroom?"** funciona no dia a dia. **"May I go to the bathroom?"** soa mais formal e ainda aparece em escola. Entenda as duas; use a que combina com a situação.

## Treine agora

Escolha o comando certo para cada situação. Faça sem olhar as tabelas na primeira tentativa.

1. O professor quer a turma em duplas: a) Work in pairs. b) Time is up.
2. Você não entendeu a instrução: a) I finished. b) Sorry, I don't understand.
3. A atividade acabou porque o prazo terminou: a) Time is up. b) Open your book.
4. Você quer saber o significado de uma palavra: a) What does it mean? b) Raise your hand.
5. A turma vai conferir as respostas junta: a) Don't listen. b) Let's check the answers.
6. Você ainda está escrevendo: a) I'm not finished yet. b) Hand in your homework.

**Gabarito:** 1. a · 2. b · 3. a · 4. a · 5. b · 6. a.

Agora fale os seis comandos certos em voz alta, como se estivesse na aula. Depois troque um detalhe: página, tempo ou nome do colega. "Open your book to page twenty." "You have two minutes." "Can I work with Lucas?" É assim que a frase deixa de ser da lista e vira sua.

## Leve para fora da sala

Na próxima aula, reunião ou vídeo em inglês, preste atenção nos verbos curtos que mandam a ação acontecer: **open**, **listen**, **check**, **send**, **wait**. Eles são pequenos, mas organizam o dia.

Se você está no **Inglês Básico 1 (A1)**, comece pelos comandos de abertura e pelas frases de ajuda. Se já está no **Básico 2 (A2)**, treine os contrastes e explique a instrução para um colega em inglês. Ensinar o comando é um jeito rápido de fixar.

Quer praticar falando, com aula e material em inglês e apoio em português só quando ele ajuda? Veja os [cursos](/cursos), passe pelos [materiais](/materiais) ou [agende uma aula experimental](/aula-experimental). Quer ser meu aluno? Fale comigo.`,
    category: "Inglês do dia a dia",
    level: "Básico 1 (A1)",
    readingTime: 6,
    published: new Date("2026-12-26T17:58:00.000Z"),
    createdAt: new Date("2026-12-26T17:58:00.000Z"),
    updatedAt: new Date("2026-12-26T17:58:00.000Z"),
    deletedAt: null,
  },
];
