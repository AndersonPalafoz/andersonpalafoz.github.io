# WhatsApp Business gratuito — textos prontos e passo a passo (Android)

Objetivo: responder rápido e com a mesma qualidade usando só o aplicativo
gratuito **WhatsApp Business**, sem API paga, sem plataforma de automação e
sem custo mensal. O site já monta a mensagem inicial do visitante e aponta
para o número certo: **71 99122-2257** (`https://wa.me/5571991222257`,
conferido em `lib/contact.ts`). Este documento é o outro lado da conversa:
o que o Anderson cola no app.

Regras destes textos:

- Nenhum preço novo aqui: valores e pacotes ficam na página de planos do
  site (https://andersonpalafoz.vercel.app/planos). Se o preço mudar lá,
  estes textos continuam certos.
- Nenhuma promessa de horário de resposta nem de vaga.
- Terças e sábados são dias de compromissos fixos do Anderson: não oferecer
  aula particular nesses dias.
- Aula experimental é online e curta (cerca de 30 minutos), para conhecer
  o aluno e o objetivo dele — não é aula completa gratuita.

## 1. Mensagem de saudação (automática, primeira conversa)

No app: **Ferramentas comerciais → Mensagem de saudação → ativar** e colar:

> Olá! Aqui é o Anderson Palafoz, professor de inglês em Salvador e online.
> Obrigado pela mensagem. Me conta rapidinho: você quer inglês para trabalho,
> viagem, escola/faculdade ou para começar do zero? E prefere aula online ou
> presencial em Salvador? Assim eu já te respondo com o caminho certo.

## 2. Mensagem de ausência

No app: **Ferramentas comerciais → Mensagem de ausência → ativar**, escolher
o horário em que você costuma estar em aula/compromisso e colar:

> Olá! Recebi sua mensagem. Neste momento estou em aula ou em compromisso e
> respondo pessoalmente assim que puder. Se quiser adiantar, me diga seu
> objetivo com o inglês (trabalho, viagem, escola ou começar do zero) e se
> prefere online ou presencial em Salvador. Obrigado pela paciência!
> — Anderson

Não prometa prazo (“respondo em 1 hora”): a ausência pode durar a manhã
inteira em dia de aula.

## 3. Respostas rápidas

No app: **Ferramentas comerciais → Respostas rápidas → +**. Cada resposta tem
um atalho (digitar `/` + atalho na conversa). Criar estas:

### /experimental — aula experimental

> A aula experimental é online, dura cerca de 30 minutos e serve para eu
> conhecer seu nível e seu objetivo, sem compromisso. Para agendar, me diga:
> 1) seu nome; 2) seu objetivo com o inglês; 3) dois ou três dias/horários
> que funcionam para você (terças e sábados eu não tenho disponibilidade
> para aulas particulares). Eu confirmo o horário por aqui.

### /planos — formatos e valores

> Trabalho com aula individual online, aula individual presencial em
> Salvador (na residência do aluno) e turma online em grupo pequeno. Os
> valores atuais e os pacotes estão sempre atualizados aqui:
> https://andersonpalafoz.vercel.app/planos — dá uma olhada e me diz qual
> formato combina com você, que eu explico os próximos passos.

### /horarios — dias disponíveis

> Minhas aulas particulares acontecem em dias combinados com cada aluno.
> Terças e sábados eu já tenho compromissos fixos, então não consigo
> encaixar aula particular nesses dias. Me diga os dias e horários que
> funcionam para você nos outros dias que eu confirmo a disponibilidade.

### /teste — teste de nível

> Se você não sabe seu nível, faz o teste gratuito do site, leva poucos
> minutos: https://andersonpalafoz.vercel.app/teste-de-nivel — no final ele
> monta uma mensagem com o resultado para você me mandar por aqui. Aí eu te
> digo por onde começar.

### /materiais — materiais e workbooks

> Os materiais ficam aqui: https://andersonpalafoz.vercel.app/materiais —
> tem material gratuito para baixar e workbooks pagos com gabarito. Se
> quiser, me diz seu nível e objetivo que eu indico por qual começar, sem
> compromisso de compra.

### /presencial — aula presencial em Salvador

> A aula presencial é em Salvador, na residência do aluno, em dia e horário
> combinados (terças e sábados não consigo). Me diz seu bairro e os horários
> que funcionam para você que eu confirmo se consigo atender.

### /online — como funciona a aula online

> A aula online é ao vivo, por videochamada, com material digital incluído
> e acesso à plataforma do site. Você só precisa de celular ou computador
> com internet. Quer agendar a experimental para conhecer? É online e dura
> cerca de 30 minutos.

### /pagamento — formas de pagamento

> O pagamento pode ser feito por Pix ou cartão, do jeito que ficar melhor
> para você, e a gente combina o vencimento no fechamento. Os valores de
> cada formato estão em https://andersonpalafoz.vercel.app/planos.

### /obrigado — encerramento gentil

> Obrigado pelo contato! Qualquer dúvida sobre as aulas, é só chamar por
> aqui. Se quiser, o próximo passo é a aula experimental online de cerca de
> 30 minutos, sem compromisso. — Anderson

## 4. Catálogo e perfil (gratuito, dentro do app)

- **Perfil comercial**: nome “Anderson Palafoz — Professor de Inglês”,
  categoria “Educação”, descrição curta: “Aulas de inglês online e
  presenciais em Salvador, do A1 ao B2. Quer ser meu aluno? Fale comigo!”,
  site https://andersonpalafoz.vercel.app e e-mail de contato do site.
- **Catálogo**: criar 3 itens sem preço inventado — “Aula experimental
  online”, “Aula individual (online ou presencial)” e “Turma online” —
  com descrição curta e link para /planos. Se colocar preço no catálogo,
  ele precisa ser exatamente o da página de planos e ser atualizado junto.
- **Etiquetas**: criar etiquetas “Novo contato”, “Experimental agendada”,
  “Aluno”, “Aguardando retorno”. Etiquetar a conversa depois do primeiro
  atendimento evita perder quem pediu experimental.

## 5. Passo a passo no Android (uma vez só, ~15 minutos)

1. Instalar o **WhatsApp Business** (gratuito, da Meta) na Play Store.
2. Abrir e registrar o número **71 99122-2257**. Atenção: um número só fica
   em um app por vez — ao migrar, o WhatsApp comum desse número é
   substituído pelo Business, mantendo conversas e grupos se você aceitar
   a transferência quando o app oferecer. Faça backup antes
   (Configurações → Conversas → Backup de conversas).
3. Preencher o perfil comercial (item 4 acima) e colocar a foto/logo.
4. Em **Ferramentas comerciais**, ativar saudação e ausência e colar os
   textos dos itens 1 e 2.
5. Criar as respostas rápidas do item 3.
6. Criar as etiquetas do item 4.
7. Testar: pedir para alguém mandar mensagem de outro número e conferir se
   a saudação chega e se `/experimental` insere o texto certo.

Nada aqui exige API do WhatsApp, número novo, cartão ou assinatura. Se um
dia o volume crescer, a API oficial é outro passo — e continua opcional.
