import { ArrowRight, MessageCircle } from "lucide-react";
import { breadcrumbSchema, faqPageSchema, publicMetadata } from "@/lib/seo";
import Script from "next/script";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { safeJsonLd } from "@/lib/json-ld";

export const metadata = publicMetadata({
  title: "Perguntas frequentes sobre aulas de inglês | Anderson Palafoz",
  description:
    "Preços, aula experimental gratuita, presencial em Salvador, turma online, níveis A1–B2 e certificado: respostas diretas de Anderson Palafoz, professor licenciado pela UFBA.",
  path: "/faq",
});

const faqItems = [
  { question: "Quanto custa estudar com você?", answer: "Individual online: R$ 75/hora (4 aulas por R$ 280; 8 por R$ 540). Individual presencial na residência do aluno, em Salvador: R$ 100/hora (4 por R$ 370; 8 por R$ 740). Turma online: R$ 450 por aluno/mês, de 4 a 8 alunos, com 2 aulas por semana (mínimo de 8 aulas/mês = R$ 56,25/hora). A aula padrão dura 1 hora e o material digital está incluído; impresso, +R$ 5 por aula. Veja a página de planos para o detalhe." },
  { question: "Como funciona a aula experimental?", answer: "É gratuita, sempre online e dura cerca de 30 minutos, mesmo para quem quer aula presencial. Nela eu confirmo seu nível em conversa, entendo seu objetivo e indico o formato. Agende pelo WhatsApp." },
  { question: "Quais níveis você atende?", answer: "As aulas vão do A1 ao B2. A biblioteca de materiais pode avançar até C1 e C2, conforme o objetivo. Não sabe seu nível? Faça o teste gratuito do site." },
  { question: "Como funciona a turma online?", answer: "A turma é só online, por videochamada no WhatsApp ou no Google Meet, com 2 aulas por semana de 1 hora, abre com no mínimo 4 alunos e tem no máximo 8. Dias e horário fixos, agrupamento por nível e próxima abertura são confirmados no WhatsApp antes da matrícula. A mensalidade de R$ 450 cobre no mínimo 8 aulas por mês: se feriado, calendário ou cancelamento meu deixar o mês com menos de 8 aulas oferecidas, a aula que faltar é reposta ou abatida proporcionalmente da mensalidade seguinte." },
  { question: "Onde é a aula presencial?", answer: "Sempre na residência do aluno, em Salvador, e só individual. Para endereços com deslocamento maior, combinamos antes de fechar — em geral, mínimo de 2 aulas seguidas no mesmo dia. Bairro e condições são confirmados antes de qualquer pagamento. O endereço é usado só para a aula e não é divulgado; para menor de idade, um responsável ou adulto autorizado fica no local durante toda a aula. Se houver risco ou condição que impeça a aula com segurança, qualquer dos lados pode interromper e a gente remarca sem contar como falta." },
  { question: "Quais dias e horários estão disponíveis?", answer: "Os dias e horários a gente combina conforme sua rotina. Nos meus cursos próprios, não atendo terças e sábados." },
  { question: "Como pago? E se eu faltar ou atrasar?", answer: "Você escolhe como pagar: Pix ou cartão de crédito. O preço total é o exibido antes de confirmar; parcelamento só existe se a página de pagamento do Stripe exibir essa opção, e eu não cobro juros pelo parcelamento (o banco emissor do cartão pode cobrar encargos próprios). Não há renovação automática nem Pix Automático sem aceite separado e cancelável. Pacotes são pagos antes de começar; na turma, a mensalidade vence no dia 10, com lembrete pelo WhatsApp e 5 dias de carência, sem multa nem juros de mora — depois da carência as aulas ficam pausadas até regularizar, sem dupla cobrança pelo período pausado. Para remarcar, avise com pelo menos 24 horas: até 2 vezes por mês, reposição em até 14 dias. Falta sem aviso conta como aula dada." },
  { question: "Qual é a validade do pacote? Perco as aulas se vencer?", answer: "O pacote de 4 aulas vale por 90 dias e o de 8 aulas, por 180 dias, a partir da confirmação do pagamento. Se precisar pausar por férias, doença ou imprevisto, avise pelo WhatsApp e a gente combina a prorrogação por escrito. Vencido o prazo, você não perde tudo: as aulas pagas e não dadas viram crédito proporcional, para remarcar, abater de um novo pacote ou mensalidade, ou pedir de volta pelo mesmo meio do pagamento, sem multa." },
  { question: "Posso desistir? Como funciona arrependimento e cancelamento?", answer: "Pode. Em contratação feita fora do estabelecimento comercial (site, WhatsApp, e-mail ou telefone), você tem direito de arrependimento em até 7 dias corridos da contratação ou do recebimento do produto ou serviço, o que ocorrer por último, sem justificativa, sem multa e com devolução integral de tudo que pagou, pelo mesmo meio do pagamento, mesmo que já tenha tido aula ou acessado o material. Basta avisar pelo mesmo canal da contratação e você recebe confirmação imediata do pedido. Depois dos 7 dias, o cancelamento comum devolve integralmente o que ainda não começou e, proporcionalmente, as aulas ainda não dadas do pacote ou as aulas futuras do mês da turma, em até 10 dias úteis após a confirmação. O detalhe está nos termos e condições." },
  { question: "Vocês emitem nota fiscal (NFS-e) ou recibo?", answer: "Você recebe o contrato ou a confirmação da contratação e o comprovante/recibo do pagamento. O regime de atuação ainda está em definição com contador, então não prometo a emissão de NFS-e nem de outro documento fiscal específico antes de esse regime ser definido; definido o regime, o documento fiscal cabível passa a ser emitido conforme a lei. Se você precisa de um documento específico para reembolso pelo empregador, pergunte antes de contratar o que pode ser emitido hoje." },
  { question: "Cupom ou condição especial é sigiloso?", answer: "Sim. Cupom e condição especial são pessoais, digitados só na página segura do Stripe, e as condições (validade e, quando houver, tempo mínimo de permanência) são informadas antes da compra. Se a condição depender de critério social, a análise é sigilosa: nada do que você informar é divulgado a outros alunos ou à turma. Sair antes do tempo de permanência combinado não gera multa nem cobrança retroativa dos meses já cursados com desconto." },
  { question: "O material está incluído?", answer: "O material digital está incluído em todos os planos. Se preferir impresso, o adicional é de R$ 5 por aula. Materiais avulsos da vitrine têm preço próprio na página de materiais." },
  { question: "Como funciona o acesso à área do aluno?", answer: "Depois da matrícula, você cria a conta de aluno e eu libero o acesso. Contas novas começam pendentes justamente para proteger materiais e dados de quem já estuda comigo." },
  { question: "O certificado é oficial?", answer: "Não. Ao concluir um nível do meu curso, você recebe um certificado de conclusão de curso livre, com o nível alcançado. Ele não é diploma, não tem reconhecimento do MEC e não é certificação oficial de proficiência. Cada certificado tem código de autenticidade verificável na página de verificação do site, que mostra só o necessário para conferir (titular, curso, nível, data e validade), sem CPF, contato, nota ou dados de pagamento." },
  { question: "Como recebo um material pago?", answer: "Você pede o material pelo WhatsApp, eu te passo o link de pagamento e, após a confirmação do pagamento, envio o PDF para o seu e-mail em até 1 dia útil. Se algo der errado na entrega, me chame no WhatsApp ou por e-mail." },
  { question: "Como falo com você?", answer: "Para aula e experimental, o WhatsApp é o caminho mais rápido. Para material comprado, parceria ou assunto detalhado, use o formulário de contato ou e-mail. Normalmente respondo em até 24 horas úteis." },
  { question: "Sou iniciante do zero. Consigo acompanhar?", answer: "Consegue. As aulas começam do A1, com vocabulário e frases do dia a dia, e avançam nível a nível até o B2. Se você já estudou antes, o teste gratuito e a aula experimental mostram de onde retomar, sem repetir o que já sabe." },
  { question: "Em quanto tempo fico fluente?", answer: "Não prometo fluência em prazo fechado: o tempo depende do seu nível inicial, da frequência das aulas e do estudo entre elas. Na aula experimental, a gente define uma meta realista para o seu objetivo e o caminho nível a nível, do A1 ao B2." },
  { question: "Preciso comprar um livro didático para acompanhar?", answer: "Não. Você não precisa comprar livro para começar: o material digital das aulas está incluído e eu indico o que usar em cada etapa do seu nível, do A1 ao B2. Se preferir material impresso, o adicional é de R$ 5 por aula; materiais avulsos da vitrine são opcionais." },
  { question: "A aula online precisa instalar algum programa?", answer: "Não precisa comprar programa: a aula online (individual, turma e experimental) é por videochamada no WhatsApp ou no Google Meet, conforme combinado, e depois da matrícula sua área do aluno fica no próprio site. Se a conexão ou a plataforma falhar e a aula não puder acontecer, a gente repõe o tempo perdido sem custo." },
  { question: "E se eu tiver uma reclamação?", answer: "Fale primeiro comigo pelo WhatsApp ou e-mail, sem custo: confirmo o recebimento e respondo com a solução ou o prazo dela. Você não precisa esgotar esse contato para reclamar no PROCON-BA ou na plataforma consumidor.gov.br. Cobrança, quando houver, é respeitosa e discreta, sem constrangimento nem exposição a terceiros; e quem tiver dificuldade com texto ou aplicativo — inclusive pessoa idosa — pode tratar de tudo por áudio ou ligação pelo WhatsApp e pedir linguagem simples, letra maior ou o acompanhamento de um familiar autorizado, sem custo." },
  { question: "Adolescente pode estudar com você?", answer: "Pode. Para aluno menor de 18 anos, a matrícula e o pagamento são feitos ou autorizados pelo responsável legal, que acompanha horários, faltas e progresso, conforme os termos e condições." },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@graph": [
    breadcrumbSchema([
      { name: "Início", path: "/" },
      { name: "Perguntas frequentes", path: "/faq" },
    ]),
    faqPageSchema(faqItems),
  ],
};

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-white text-foreground dark:bg-background dark:text-foreground">
      <Script id="faq-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }} />
      <section className="public-hero px-4 py-20 sm:px-6 md:px-8 lg:px-16 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <PageHeader
              kicker="Anderson Palafoz / Professor de Inglês"
              title="Perguntas frequentes sobre as aulas"
              lede="Preço, experimental gratuita, presencial na sua residência em Salvador, turma online, níveis do A1 ao B2 e certificado — sem letra miúda. Se a sua dúvida não estiver aqui, me chame no WhatsApp."
            />
            <div className="rounded-lg border border-border bg-white dark:border-border dark:bg-card p-6 shadow-sm sm:p-8">
              <MessageCircle className="text-primary dark:text-brand-300" size={28} aria-hidden="true" />
              <h2 className="mt-4 text-2xl font-bold text-foreground dark:text-foreground">Ainda ficou com dúvida?</h2>
              <p className="mt-3 text-base leading-7 text-muted-foreground">Me diga seu objetivo e seu bairro, se for presencial em Salvador: eu confirmo formato, nível de partida e condições antes de você fechar qualquer plano.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href="/contato" className="btn-primary min-h-12 w-full sm:w-auto">Falar comigo <ArrowRight size={18} aria-hidden="true" /></Link>
                <Link href="/teste-de-nivel" className="btn-secondary min-h-12 w-full sm:w-auto">Fazer o teste de nível gratuito</Link>
              </div>
              <nav aria-label="Atalhos" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 text-base font-bold">
                <Link href="/salvador" className="text-primary hover:underline dark:text-brand-300">Salvador e online</Link>
                <Link href="/niveis" className="text-primary hover:underline dark:text-brand-300">Níveis A1–B2</Link>
                <Link href="/sobre" className="text-primary hover:underline dark:text-brand-300">Sobre Anderson</Link>
                <Link href="/planos" className="text-primary hover:underline dark:text-brand-300">Planos e preços</Link>
              </nav>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24">
        <div className="mx-auto max-w-4xl">
          <div className="space-y-3">
            {faqItems.map((item) => (
              <details key={item.question} className="group rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-card px-5 py-4 shadow-sm transition open:border-primary/25 dark:open:border-primary/30 sm:px-6">
                <summary className="flex min-h-11 cursor-pointer list-none items-center pr-10 text-base font-semibold text-foreground dark:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                  <span className="relative block after:absolute after:right-0 after:top-1/2 after:text-2xl after:font-normal after:text-primary after:content-['+'] after:-translate-y-1/2 group-open:after:content-['−']">{item.question}</span>
                </summary>
                <p className="max-w-3xl pt-3 text-base leading-7 text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-base leading-6 text-muted-foreground">Preços completos em <Link href="/planos" className="font-bold text-primary hover:underline dark:text-brand-300">planos e preços</Link>; condições em <Link href="/termos" className="font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link>.</p>
        </div>
      </section>

      <section className="border-t border-border on-brand bg-primary px-4 py-14 text-white dark:border-border sm:px-6 lg:px-16 dark:bg-[#B5121B]">
        <div className="mx-auto flex max-w-4xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-black uppercase tracking-[0.16em] text-white">Próximo passo</p>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">Não encontrou a resposta?</h2>
            <p className="mt-2 text-base leading-7 text-white/90">Envie sua dúvida pelo contato ou WhatsApp: eu respondo com o formato, o nível de partida e as condições para o seu objetivo.</p>
          </div>
          <Link href="/contato" className="btn-on-brand btn-secondary min-h-12 w-full shrink-0 border-white bg-white sm:w-auto">Falar comigo <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  );
}
