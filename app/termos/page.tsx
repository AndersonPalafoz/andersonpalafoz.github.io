import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Termos e condições | Anderson Palafoz",
  description: "Condições das aulas, pacotes, turma online e materiais de Anderson Palafoz, em linguagem direta.",
  alternates: { canonical: "/termos" },
};

const sections = [
  { title: "1. Aulas e formatos", body: "As aulas vão do A1 ao B2, com duração padrão de 1 hora. Formatos: individual online (R$ 75/hora), individual presencial na residência do aluno em Salvador (R$ 100/hora) e turma online de 4 a 8 alunos, 2 aulas por semana de 1 hora (R$ 450/mês, mensalidade fixa que já considera o calendário do mês). Dias e horários são combinados; nos cursos próprios, não há atendimento às terças e sábados." },
  { title: "2. Aula experimental e teste de nível", body: "O teste de nível do site é uma autoavaliação gratuita e não vale como certificado. A aula experimental é gratuita, online, de cerca de 30 minutos, sem compromisso de matrícula." },
  { title: "3. Matrícula, pagamento e pacotes", body: "Nenhuma matrícula é fechada sem confirmação no WhatsApp de formato, dias, horários e, na turma, próxima abertura. O pagamento é por Pix ou cartão de crédito, à escolha do aluno: pacotes são pagos antes de começar e a mensalidade da turma vence no dia 10, com lembrete pelo WhatsApp e 5 dias de carência; após a carência, as aulas ficam pausadas até a regularização. Pacotes: online 4 aulas por R$ 280 e 8 por R$ 540; presencial 4 por R$ 370 e 8 por R$ 740." },
  { title: "4. Presencial em Salvador", body: "A aula presencial é só individual e acontece na residência do aluno. Para endereços com deslocamento maior, em geral vale o mínimo de 2 aulas seguidas no mesmo dia, combinado antes de fechar. Bairro e condições são confirmados antes de qualquer pagamento; se o endereço não for viável, isso é dito antes." },
  { title: "5. Falta, remarcação e atraso", body: "Remarcação sem custo com aviso pelo WhatsApp de pelo menos 24 horas, até 2 vezes por mês no individual, com reposição em até 14 dias. Falta sem aviso, ou aviso com menos de 24 horas, conta como aula dada. Na turma, a falta não gera reposição individual, mas o aluno recebe o material da aula. Se o professor precisar faltar, a aula é reposta integralmente." },
  { title: "6. Materiais", body: "O material digital das aulas está incluído; impresso tem adicional de R$ 5 por aula. Materiais avulsos pagos da vitrine são entregues em PDF por e-mail após a confirmação do pagamento pelo Stripe. Se a entrega falhar, fale comigo pelo WhatsApp ou e-mail para resolver." },
  { title: "7. Área do aluno e certificado", body: "O acesso à área do aluno é liberado após a matrícula e a análise do pedido de conta. O certificado emitido é de conclusão do meu curso, com horas e nível; não é certificação oficial de proficiência." },
  { title: "8. Privacidade", body: "O tratamento de dados pessoais segue a Política de Privacidade do site. Dúvidas sobre dados podem ser enviadas pela página de contato ou por e-mail." },
];

export default function TermosPage() {
  return (
    <main className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={16} /> Voltar para a página inicial</Link>
          <PageHeader kicker="Transparência" title="Termos e condições" lede="Última atualização: 19 de dezembro de 2026. Em linguagem direta, sem letra miúda escondida." />
        </div>
        <div className="surface-card p-6 sm:p-10">
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-2xl font-bold text-foreground">{section.title}</h2>
                <p className="leading-7 text-muted-foreground">{section.body}</p>
              </section>
            ))}
          </div>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">Veja também <Link href="/planos" className="font-bold text-primary hover:underline">planos e preços</Link>, <Link href="/faq" className="font-bold text-primary hover:underline">perguntas frequentes</Link> e <Link href="/politica-privacidade" className="font-bold text-primary hover:underline">política de privacidade</Link>.</p>
      </div>
    </main>
  );
}
