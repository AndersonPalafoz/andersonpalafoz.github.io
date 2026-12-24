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

E se você quer treinar falando, com correção na hora, [agende uma aula experimental](/contato#experimental) e a gente conversa sobre o seu objetivo — sem compromisso de fechar pacote. Quer ser meu aluno? Fale comigo.`,
    category: "Gramática prática",
    level: "A1-A2",
    readingTime: 5,
    published: new Date("2026-12-14T12:33:00.000Z"),
    createdAt: new Date("2026-12-14T12:33:00.000Z"),
    updatedAt: new Date("2026-12-23T12:00:00.000Z"),
    deletedAt: null,
  },
];
