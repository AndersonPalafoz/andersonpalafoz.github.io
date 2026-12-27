import Link from "next/link";
import { publicMetadata } from "@/lib/seo";
import { ArrowRight, CalendarDays, Check, Clock, FileText, GraduationCap, Home, MessageCircle, MonitorSmartphone, Users } from "lucide-react";
import { buildWhatsAppUrl, CONTACT_WHATSAPP_HOMEPAGE_URL, CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";

export const metadata = publicMetadata({ title: "Planos e preços | Anderson Palafoz", description: "Preços das aulas de inglês de Anderson Palafoz: individual online e presencial, turma online, pacotes e aula experimental.", path: "/planos" });

const includedItems = [
  { icon: FileText, text: "Material digital incluído" },
  { icon: GraduationCap, text: "Área do aluno após matrícula e liberação do acesso" },
];

export default function PlanosPage() {
  return (
    <div className="w-full">
      {/* Hero */}
      <section className="on-brand relative bg-[#0B1F3A] flex min-h-[52vh] items-center px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-7xl">
          <div className="max-w-3xl space-y-8">
            <PageHeader
              kicker="Planos · sem surpresa"
              title={
                <>
                  Preços claros,
                  <span className="text-[#FCA5A5]"> sem surpresa</span>
                </>
              }
              lede="Preço aberto, do meu jeito: você vê formato, valor e condições antes de fechar. Material digital incluído, experimental gratuita antes de qualquer compromisso. Quer ser meu aluno? Fale comigo."
            />
          </div>
        </div>
      </section>

      {/* Planos */}
      <section className="bg-white px-4 py-20 dark:bg-background md:px-8 lg:px-16" aria-labelledby="planos-title">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 max-w-2xl">
            <span className="section-kicker">Escolha seu formato</span>
            <h2 id="planos-title" className="mt-4 text-4xl font-black text-foreground dark:text-foreground md:text-5xl">
              Três jeitos de estudar comigo
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">
              A aula padrão dura 1 hora. Os dias e horários a gente combina — nos meus cursos próprios, não atendo terças e sábados.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Individual online */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                <MonitorSmartphone size={16} aria-hidden="true" />
                Individual online
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 75</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /hora</span>
              </p>
              <ul className="mt-6 space-y-3 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Aula de 1 hora, só você e eu</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Online, de onde você estiver</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Dias e horários a combinar</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />{text}</li>
                ))}
              </ul>
              <div className="mb-8 mt-6 space-y-2 border-t border-border pt-6 text-base">
                <p className="font-bold text-foreground dark:text-foreground">Pacotes — quanto mais aulas, menor o preço:</p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">4 aulas — <strong className="text-foreground dark:text-foreground">R$ 280</strong> <span className="line-through">R$ 300</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">8 aulas — <strong className="text-foreground dark:text-foreground">R$ 520</strong> <span className="line-through">R$ 600</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">Validade: 4 aulas em 90 dias; 8 aulas em 180 dias. Vencido o prazo, as aulas não dadas viram crédito proporcional — nunca perda total.</p>
              </div>
              <TrackedWhatsAppLink href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a aula individual online.")} placement="planos-card" action="individual-online" className="btn-primary mt-auto min-h-12 w-full">
                <MessageCircle size={18} aria-hidden="true" />
                Quero a individual online
              </TrackedWhatsAppLink>
            </article>

            {/* Individual presencial */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                <Home size={16} aria-hidden="true" />
                Individual presencial
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 100</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /hora</span>
              </p>
              <ul className="mt-6 space-y-3 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Aula de 1 hora, só você e eu</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Na sua casa, em Salvador — sempre na residência do aluno; bairro e deslocamento confirmados antes de fechar</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Dias e horários a combinar</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />{text}</li>
                ))}
              </ul>
              <div className="mb-8 mt-6 space-y-2 border-t border-border pt-6 text-base">
                <p className="font-bold text-foreground dark:text-foreground">Pacotes — quanto mais aulas, menor o preço:</p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">4 aulas — <strong className="text-foreground dark:text-foreground">R$ 370</strong> <span className="line-through">R$ 400</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">8 aulas — <strong className="text-foreground dark:text-foreground">R$ 700</strong> <span className="line-through">R$ 800</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">Validade: 4 aulas em 90 dias; 8 aulas em 180 dias. Vencido o prazo, as aulas não dadas viram crédito proporcional — nunca perda total.</p>
              </div>
              <TrackedWhatsAppLink href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a aula individual presencial. Meu bairro é: ")} placement="planos-card" action="individual-presencial" className="btn-primary mt-auto min-h-12 w-full">
                <MessageCircle size={18} aria-hidden="true" />
                Quero a presencial
              </TrackedWhatsAppLink>
              <Link href="/salvador" className="mt-3 inline-flex min-h-11 items-center justify-center text-base font-bold text-primary underline underline-offset-4 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200">
                Como funciona em Salvador e online
              </Link>
            </article>

            {/* Turma online */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                <Users size={16} aria-hidden="true" />
                Turma online
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 450</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /aluno/mês</span>
              </p>
              <p className="mt-2 text-base font-bold leading-6 text-foreground dark:text-foreground">
                2 aulas por semana, no mínimo 8 aulas por mês — sai a R$ 56,25/hora, contra R$ 75/hora no individual online. Turma fundadora: R$ 400/aluno/mês enquanto matriculado.
              </p>
              <p className="mt-2 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
                Turma só online, por videochamada no WhatsApp ou no Google Meet, com 4 a 6 alunos, 2 aulas por semana de 1 hora. Se feriado, calendário ou cancelamento do professor deixar o mês com menos de 8 aulas oferecidas, a aula que faltar é reposta ou abatida proporcionalmente da mensalidade seguinte. Dias e horário fixos de cada turma são confirmados antes da matrícula.
              </p>
              <ul className="mb-8 mt-6 space-y-3 text-base leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />Aula de 1 hora, em turma só online</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />2 aulas por semana, dias fixos — nos meus cursos próprios, não atendo terças e sábados</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />No máximo 6 alunos por turma</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />A turma só abre com no mínimo 4 alunos</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />{text}</li>
                ))}
              </ul>
              <TrackedWhatsAppLink href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a turma online: dias, horários, frequência e próxima abertura.")} placement="planos-card" action="turma-online" className="btn-primary mt-auto min-h-12 w-full">
                <MessageCircle size={18} aria-hidden="true" />
                Quero entrar numa turma
              </TrackedWhatsAppLink>
            </article>
          </div>
        </div>
      </section>

      {/* Comparativo de formatos */}
      <section className="border-t border-border bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="comparativo-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Compare antes de escolher</p>
            <h2 id="comparativo-title" className="mt-3 text-3xl font-black tracking-tight text-foreground md:text-4xl">Qual formato combina com você?</h2>
            <p className="mt-4 leading-7 text-muted-foreground">Os três formatos têm o mesmo professor, material digital incluído e acompanhamento de perto. O que muda é onde a aula acontece, quantas pessoas participam e como a rotina se organiza.</p>
          </div>
          <div className="mt-8 grid gap-4 lg:hidden">
            {[
              { name: "Individual online", price: "R$ 75/hora", details: ["Pacotes: 4 por R$ 280 · 8 por R$ 520", "Online, de onde você estiver", "Só você e eu, dias a combinar", "Ideal para objetivo específico e ritmo próprio"] },
              { name: "Individual presencial", price: "R$ 100/hora", details: ["Pacotes: 4 por R$ 370 · 8 por R$ 700", "Na residência do aluno, em Salvador", "Só você e eu, dias a combinar", "Ideal para quem prefere aula presencial em casa"] },
              { name: "Turma online", price: "R$ 450/aluno/mês", details: ["Turma fundadora: R$ 400/aluno/mês enquanto matriculado", "Online, com 4 a 6 alunos do mesmo nível", "2 aulas por semana de 1 hora, dias fixos", "Ideal para rotina fixa e aprendizagem em grupo"] },
            ].map((format) => (
              <article key={format.name} className="surface-card p-5">
                <h3 className="text-xl font-black text-foreground">{format.name}</h3>
                <p className="mt-2 text-2xl font-black text-primary dark:text-brand-300">{format.price}</p>
                <ul className="mt-4 space-y-2 text-base leading-6 text-muted-foreground">
                  {format.details.map((detail) => <li key={detail} className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />{detail}</li>)}
                </ul>
              </article>
            ))}
          </div>
          <div className="mt-8 hidden overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:block" tabIndex={0} role="region" aria-label="Tabela comparativa de formatos">
            <table className="w-full border-collapse text-left text-base leading-6">
              <caption className="sr-only">Comparativo entre individual online, individual presencial e turma online</caption>
              <thead>
                <tr className="bg-muted/60 dark:bg-card">
                  <th scope="col" className="sticky left-0 z-20 border-r border-border bg-neutral-100 p-4 font-black text-foreground dark:bg-card">Critério</th>
                  <th scope="col" className="p-4 font-black text-foreground">Individual online</th>
                  <th scope="col" className="p-4 font-black text-foreground">Individual presencial</th>
                  <th scope="col" className="p-4 font-black text-foreground">Turma online</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[
                  ["Preço", "R$ 75/hora; pacotes de 4 por R$ 280 e de 8 por R$ 520", "R$ 100/hora; pacotes de 4 por R$ 370 e de 8 por R$ 700", "R$ 450/aluno/mês; turma fundadora R$ 400/aluno/mês enquanto matriculado (2 aulas/semana, mínimo de 8 aulas/mês)"],
                  ["Onde", "Online, de onde você estiver", "Na residência do aluno, em Salvador", "Online, em turma"],
                  ["Quem participa", "Só você e eu", "Só você e eu", "De 4 a 6 alunos do mesmo nível"],
                  ["Rotina", "Dias e horários a combinar", "Dias e horários a combinar", "2 aulas por semana de 1 hora, dias fixos"],
                  ["Ideal para", "Objetivo específico e ritmo próprio", "Quem prefere aula presencial em casa", "Quem aprende bem em grupo e quer rotina fixa"],
                ].map(([criterion, online, presencial, turma]) => (
                  <tr key={criterion}>
                    <th scope="row" className="sticky left-0 z-10 border-r border-border bg-white p-4 font-black text-foreground dark:bg-background">{criterion}</th>
                    <td className="p-4 text-muted-foreground">{online}</td>
                    <td className="p-4 text-muted-foreground">{presencial}</td>
                    <td className="p-4 text-muted-foreground">{turma}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 max-w-3xl">
            <h3 className="text-xl font-black text-foreground">Incluído em todos os formatos</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                "Teste de nível gratuito e aula experimental online de cerca de 30 minutos",
                "Material digital incluído (impresso: +R$ 5 por aula)",
                "Área do aluno após matrícula e liberação do acesso",
                "Certificado de conclusão ao concluir um nível, com verificação pública mínima do código (titular, curso, nível, data e validade)",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-base leading-6 text-muted-foreground">
                  <Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary dark:text-brand-300" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-base leading-6 text-muted-foreground">
              É um curso livre de idiomas, sem reconhecimento do MEC. O certificado é meu, de conclusão do curso; não é diploma nem certificado oficial de proficiência.{" "}
              <Link href="/verificar" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">Verificar um certificado</Link>
            </p>
          </div>
        </div>
      </section>

      {/* Regras */}
      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:border-border dark:bg-background md:px-8 lg:px-16" aria-labelledby="regras-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Antes de escolher</p>
            <h2 id="regras-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Vale saber</h2>
          </div>
          <ul className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { icon: Clock, text: "A aula padrão dura 1 hora. Os dias e horários a gente combina — nos meus cursos próprios, não atendo terças e sábados." },
              { icon: Users, text: "A turma é só online, por videochamada no WhatsApp ou no Google Meet, 2 aulas por semana de 1 hora, e só abre com no mínimo 4 alunos. No máximo 6 por turma. A mensalidade cobre no mínimo 8 aulas por mês: se feriado, calendário ou cancelamento do professor deixar o mês com menos de 8 aulas oferecidas, a aula que faltar é reposta em data combinada ou abatida proporcionalmente da mensalidade seguinte." },
              { icon: Home, text: "O presencial é só individual, na residência do aluno, em Salvador, com endereço usado só para a aula e não divulgado. Para endereços com deslocamento maior, combinamos antes de fechar — em geral, mínimo de 2 aulas seguidas no mesmo dia. Bairro e condições são confirmados no WhatsApp antes de qualquer pagamento. Para menor de idade, um responsável ou adulto autorizado fica no local durante toda a aula; se houver risco à segurança de qualquer dos lados, a aula é interrompida e remarcada sem contar como falta." },
              { icon: FileText, text: "O material digital está incluído em todos os planos. Se preferir impresso, o adicional é de R$ 5 por aula." },
              { icon: MessageCircle, text: "Você escolhe como pagar: Pix ou cartão de crédito, pelo preço total exibido antes de confirmar. Parcelamento só se a página de pagamento do Stripe exibir essa opção, sem juros cobrados pelo professor (o banco emissor do cartão pode cobrar encargos próprios). Sem renovação automática e sem Pix Automático, salvo aceite separado e cancelável. Pacotes são pagos antes de começar; na turma, a mensalidade vence no dia 10, com lembrete pelo WhatsApp e 5 dias de carência, sem multa nem juros de mora; depois da carência, as aulas ficam pausadas até regularizar, sem dupla cobrança pelo período pausado." },
              { icon: CalendarDays, text: "Validade do pacote: 4 aulas em 90 dias e 8 aulas em 180 dias, a partir da confirmação do pagamento, com prorrogação combinada por escrito em caso de pausa. Vencido o prazo, as aulas pagas e não dadas viram crédito proporcional para remarcar, abater ou pedir de volta — nunca perda total, sem multa." },
              { icon: FileText, text: "Cupom ou condição especial é pessoal e sigiloso, digitado só na página segura do Stripe, com validade e eventual tempo de permanência informados antes da compra; critério social, quando houver, não é divulgado a outros alunos nem à turma. Você recebe contrato/confirmação e recibo do pagamento; documento fiscal específico (como NFS-e) só é prometido depois que o regime de atuação for definido — pergunte antes se precisar de um documento para reembolso." },
              { icon: CalendarDays, text: "Precisa remarcar? Avise pelo WhatsApp com pelo menos 24 horas de antecedência: reagendamos sem custo, até 2 vezes por mês, com reposição em até 14 dias. Falta sem aviso, ou aviso em cima da hora, conta como aula dada. Na turma, a falta não gera reposição individual, mas você recebe o material da aula." },
              { icon: Users, text: "Na turma online, dias e horário fixos, agrupamento por nível e próxima abertura são confirmados antes da matrícula." },
              { icon: CalendarDays, text: "A aula experimental é gratuita, sempre online e dura cerca de 30 minutos — mesmo para quem quer o presencial." },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-5 py-5">
                <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />
                <span className="text-base leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-3xl text-base leading-6 text-muted-foreground">Veja também as <Link href="/faq" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">perguntas frequentes</Link> e os <Link href="/termos" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link>.</p>
        </div>
      </section>

      {/* Como começar */}
      <section className="bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="comecar-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">Como começar</p>
            <h2 id="comecar-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Três passos e você já está estudando</h2>
          </div>
          <ol className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { title: "Descubra seu nível", text: "Faça o teste de nível gratuito do site para a gente saber de onde começar.", href: "/teste-de-nivel", linkLabel: "Fazer o teste de nível" },
              { title: "Chame no WhatsApp", text: "A gente conversa sobre seu objetivo, seu nível e o melhor formato para a sua rotina.", href: CONTACT_WHATSAPP_HOMEPAGE_URL, linkLabel: "Chamar no WhatsApp" },
              { title: "Agende a aula experimental", text: "Uma aula online gratuita de cerca de 30 minutos para conhecer o jeito de ensinar antes de decidir.", href: CONTACT_WHATSAPP_TRIAL_URL, linkLabel: "Agendar aula experimental" },
            ].map(({ title, text, href, linkLabel }, index) => (
              <li key={title} className="flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary dark:text-brand-300">0{index + 1}</span>
                <span className="min-w-0">
                  <span className="block font-black text-foreground dark:text-foreground">{title}</span>
                  <span className="mt-1 block text-base leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                  <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined} className="mt-2 inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary hover:text-brand-800 dark:text-white dark:hover:text-brand-200">
                    {linkLabel}
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Dúvidas rápidas — respostas reais do FAQ, sem sair dos planos */}
      <section className="border-t border-border bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="planos-faq-title">
        <div className="mx-auto max-w-3xl">
          <h2 id="planos-faq-title" className="text-3xl font-black tracking-tight text-foreground md:text-4xl">Dúvidas rápidas</h2>
          <div className="mt-8 space-y-3">
            {[
              { q: "Sou iniciante do zero. Consigo acompanhar?", a: "Consegue. As aulas começam do A1, com vocabulário e frases do dia a dia, e avançam nível a nível até o B2. Se você já estudou antes, o teste gratuito e a aula experimental mostram de onde retomar." },
              { q: "Em quanto tempo fico fluente?", a: "Não prometo fluência em prazo fechado: o tempo depende do seu nível inicial, da frequência das aulas e do estudo entre elas. Na aula experimental, a gente define uma meta realista para o seu objetivo." },
              { q: "Preciso comprar livro ou material?", a: "O material digital das aulas está incluído em todos os planos. Se preferir impresso, o adicional é de R$ 5 por aula." },
              { q: "Como pago? E se eu faltar?", a: "Pix ou cartão de crédito, pelo preço total exibido antes de confirmar, sem renovação automática. Pacotes são pagos antes de começar (4 aulas valem 90 dias; 8 aulas, 180 dias, sem perda total no vencimento); na turma, a mensalidade de R$ 450 cobre no mínimo 8 aulas/mês, vence no dia 10 e tem 5 dias de carência, sem multa nem juros de mora. Para remarcar, avise com pelo menos 24 horas." },
              { q: "Posso desistir depois de pagar?", a: "Pode: em contratação pelo site, WhatsApp, e-mail ou telefone, o arrependimento em até 7 dias corridos devolve tudo que você pagou, sem multa. Depois disso, o cancelamento devolve proporcionalmente as aulas ainda não dadas. Detalhe nos termos e condições." },
            ].map((item) => (
              <details key={item.q} className="rounded-lg border border-border bg-muted/60 px-5 py-4 dark:bg-card">
                <summary className="cursor-pointer list-none font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">{item.q}</summary>
                <p className="mt-3 leading-7 text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 leading-6 text-muted-foreground">Todas as respostas em <Link href="/faq" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">perguntas frequentes</Link>.</p>
        </div>
      </section>

      {/* CTA */}
      <section className="on-brand bg-primary px-4 py-20 md:px-8 lg:px-16 dark:bg-[#B5121B]">
        <div className="mx-auto max-w-4xl space-y-8 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Ainda em dúvida? Fala comigo no WhatsApp.</h2>
          <p className="text-lg text-brand-100">
            Me diz seu objetivo e a sua rotina que a gente escolhe juntos o melhor formato para você.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="planos-cta" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-8 py-4 text-lg font-semibold text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">
              <MessageCircle size={20} aria-hidden="true" />
              Falar no WhatsApp
            </TrackedWhatsAppLink>
            <TrackedWhatsAppLink href={CONTACT_WHATSAPP_TRIAL_URL} placement="planos-cta" action="trial" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Agendar aula experimental
            </TrackedWhatsAppLink>
          </div>
        </div>
      </section>
    </div>
  );
}
