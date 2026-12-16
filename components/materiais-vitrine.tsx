import { Download, ShoppingCart } from "lucide-react";
import { capaEntrevistas, capaFrases, capaGuia, capaWorkbook } from "./materiais-capas";
import { capaPastSimple20261214, capaTrabalho20261214 } from "./materiais-capas-20261214";

type MaterialDestaque = {
  titulo: string;
  nivel: string;
  paginas: number;
  descricao: string;
  capa?: string;
  preco: string | null;
  href: string;
};

const MATERIAIS: MaterialDestaque[] = [
  {
    titulo: "Guia de Sobrevivência em Inglês",
    nivel: "A1",
    paginas: 4,
    descricao: "Do aeroporto de Salvador ao restaurante lá fora: frases com tradução e pronúncia, cena real de chegada e 6 frases de resgate para nunca travar.",
    capa: capaGuia,
    preco: null as string | null,
    href: "/materiais/guia-de-sobrevivencia-em-ingles-a1.pdf",
  },
  {
    titulo: "50 Frases para o Dia a Dia",
    nivel: "A1–A2",
    paginas: 4,
    descricao: "As frases do seu dia — ônibus na Paralela, café da manhã, trabalho — numeradas por situação, com moldes para criar centenas de outras.",
    capa: capaFrases,
    preco: null,
    href: "/materiais/50-frases-para-o-dia-a-dia-a1-a2.pdf",
  },
  {
    titulo: "Workbook Present Simple e Rotina",
    nivel: "A1–A2",
    paginas: 12,
    descricao: "Sua rotina de verdade em inglês: 60+ exercícios com gabarito, leitura de um dia em Salvador e os erros que mais entregam o brasileiro.",
    capa: capaWorkbook,
    preco: "R$ 19,90",
    href: "https://buy.stripe.com/00w5kEf5D7Ebfjn0RI6Na01",
  },
  {
    titulo: "Inglês para Entrevistas de Emprego",
    nivel: "A2–B1",
    paginas: 12,
    descricao: "Apresentação de 60 segundos, método STAR com exemplos concretos e simulação completa para você treinar em voz alta por 7 dias.",
    capa: capaEntrevistas,
    preco: "R$ 29,90",
    href: "https://buy.stripe.com/cNiaEY8Hfe2z9Z32ZQ6Na02",
  },
  {
    titulo: "Inglês no trabalho: mensagens e e-mails curtos",
    nivel: "A2",
    paginas: 4,
    descricao: "Saudação, pedido educado, e-mail curto completo e respostas de WhatsApp de trabalho — modelos prontos com tradução e pronúncia.",
    capa: capaTrabalho20261214,
    preco: null,
    href: "/materiais/ingles-no-trabalho-mensagens-emails-a2.pdf",
  },
  {
    titulo: "Workbook Past Simple: conte sua história em inglês",
    nivel: "A1–A2",
    paginas: 12,
    descricao: "Teoria curta do passado, 20 verbos essenciais, exercícios com gabarito, leitura de um dia em Salvador e produção guiada da sua história.",
    capa: capaPastSimple20261214,
    preco: "R$ 24,90",
    href: "https://buy.stripe.com/9B6fZi6z7gaH6MRfMC6Na03",
  },
];

export const TOTAL_MATERIAIS_VITRINE = MATERIAIS.length;

export function MateriaisVitrine() {
  return (
    <section className="py-16 px-4 md:px-8 lg:px-16">
      <div className="max-w-7xl mx-auto w-full">
        <h2 className="text-3xl font-bold">Materiais em destaque</h2>
        <p className="mt-2 text-muted-foreground">
          Baixe os gratuitos agora. Nos pagos, o pagamento é pelo Stripe e eu envio o PDF para o seu e-mail após a confirmação.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MATERIAIS.map((m) => (
            <article key={m.titulo} className="surface-card flex flex-col overflow-hidden">
              {m.capa ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.capa} alt={`Capa ilustrada de ${m.titulo}`} className="aspect-[3/1] w-full object-cover" loading="lazy" />
              ) : null}
              <div className="flex flex-1 flex-col p-6">
              <span className="text-xs font-bold uppercase text-primary">
                {m.nivel} · {m.paginas} páginas · PDF
              </span>
              <h3 className="mt-2 text-lg font-bold leading-snug">{m.titulo}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{m.descricao}</p>
              <p className="mt-4 text-xl font-bold">{m.preco ?? "Gratuito"}</p>
              {m.preco ? (
                <a
                  href={m.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  <ShoppingCart size={16} aria-hidden="true" /> Comprar agora
                </a>
              ) : (
                <a
                  href={m.href}
                  download
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  <Download size={16} aria-hidden="true" /> Baixar grátis
                </a>
              )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
