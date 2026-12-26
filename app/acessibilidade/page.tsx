import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { publicMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = publicMetadata({
  title: "Acessibilidade | Anderson Palafoz",
  description:
    "Declaração de acessibilidade do site e das aulas de Anderson Palafoz, Professor de Inglês: compromisso, canal para pedir adaptação, prazos e limitações conhecidas.",
  path: "/acessibilidade",
});

type Section = { title: string; paragraphs: string[]; bullets?: string[] };

const sections: Section[] = [
  {
    title: "1. Compromisso",
    paragraphs: [
      "Este site e as aulas de Anderson Bacelar Palafoz, Professor de Inglês, em Salvador/BA, devem poder ser usados por pessoas com deficiência e por quem usa tecnologia assistiva. Nosso compromisso é buscar atender às Diretrizes de Acessibilidade para Conteúdo Web (WCAG) 2.2, nível AA, como referência de trabalho — sem afirmar conformidade total enquanto houver barreiras conhecidas, que são declaradas na seção 4 e corrigidas de forma contínua.",
      "Acessibilidade aqui não é só o site: vale também para a aula, o material e a avaliação. Adaptação razoável não tem custo adicional para o aluno.",
    ],
  },
  {
    title: "2. O que já buscamos garantir",
    paragraphs: ["Na construção e revisão das páginas e materiais, buscamos:"],
    bullets: [
      "navegação por teclado, com foco visível e ordem de leitura lógica;",
      "textos alternativos em imagens que transmitem informação e rótulos acessíveis em botões e links;",
      "contraste de cores legível, temas claro e escuro e opção de alto contraste no menu de tema e acessibilidade;",
      "texto que pode ser ampliado com o zoom do navegador sem perda de conteúdo, e alvos de toque com tamanho mínimo confortável;",
      "linguagem direta nas páginas de termos, privacidade e preços, sem letra miúda escondida;",
      "respeito à preferência de redução de movimento do seu aparelho, quando ela estiver ativada.",
    ],
  },
  {
    title: "3. Como pedir adaptação e prazos",
    paragraphs: [
      "Canal de acessibilidade: escreva para " + CONTACT_EMAIL + " com o assunto \"Acessibilidade\" seguido do pedido, ou fale pelo WhatsApp 71 99122-2257 identificando o pedido como de acessibilidade. Você pode pedir antes da matrícula, durante o curso ou ao encontrar uma barreira neste site — não é preciso ser aluno para relatar uma barreira.",
      "Prazos: confirmamos o recebimento em até 2 dias úteis e respondemos com a adaptação proposta ou o plano de correção em até 10 dias úteis. Adaptação de aula ou material é combinada antes da aula em que ela for necessária; se o pedido chegar em cima da hora, fazemos o possível para aquela aula e garantimos a adaptação a partir da seguinte, sem prejuízo de nota ou frequência por barreira nossa.",
      "Exemplos de adaptação que podem ser combinados: material em fonte ampliada ou em formato digital acessível a leitor de tela; transcrição ou legenda de áudio e vídeo usados na aula, quando disponíveis ou produzíveis; tempo adicional em atividades e avaliações; descrição verbal de imagens e do que é escrito no quadro; e formato alternativo para atividade de Speaking ou de escuta. Basta descrever a necessidade prática: não exigimos laudo nem diagnóstico para adaptar a aula, e a informação que você compartilhar é tratada como dado sensível, com consentimento específico, conforme a Política de Privacidade.",
    ],
  },
  {
    title: "4. Limitações conhecidas",
    paragraphs: [
      "Somos transparentes sobre o que ainda pode não estar acessível: materiais antigos em PDF podem não ter estrutura adequada para leitor de tela; vídeos e conteúdos de terceiros incorporados à aula (como YouTube) dependem das legendas e recursos da plataforma de origem; e alguma página ou recurso novo pode entrar no ar com barreira não detectada nos testes. Em qualquer desses casos, peça pelo canal da seção 3: oferecemos o conteúdo em formato alternativo e registramos a correção.",
      "Se uma barreira impedir você de contratar, pagar, assistir à aula ou entregar uma atividade, o atendimento é feito pelo canal que funcionar para você (e-mail ou WhatsApp), sem perda de prazo, desconto ou direito por causa da barreira.",
    ],
  },
  {
    title: "5. Relatar uma barreira",
    paragraphs: [
      "Ao relatar, se puder, diga a página ou material, o aparelho e navegador usados e a tecnologia assistiva, se houver. Isso ajuda a reproduzir e corrigir mais rápido, mas não é obrigatório: relato simples também é atendido nos prazos da seção 3.",
      "Esta declaração é revisada quando o site muda de forma relevante. Última revisão: 26 de dezembro de 2026.",
    ],
  },
];

export default function AcessibilidadePage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300"><ArrowLeft size={16} /> Voltar para a página inicial</Link>
          <PageHeader kicker="Transparência" title="Acessibilidade" lede="Anderson Palafoz — Professor de Inglês. Última atualização: 26 de dezembro de 2026. Como pedir adaptação, em que prazo respondemos e quais limitações ainda conhecemos." />
        </div>
        <div className="surface-card p-6 sm:p-10">
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-2xl font-bold text-foreground">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)} className="text-base leading-7 text-muted-foreground">{paragraph}</p>
                ))}
                {section.bullets ? (
                  <ul className="list-disc space-y-2 pl-6 text-base leading-7 text-muted-foreground">
                    {section.bullets.map((item) => (
                      <li key={item.slice(0, 48)}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </div>
        <p className="text-base leading-7 text-muted-foreground">
          Pedir adaptação ou relatar barreira:{" "}
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Acessibilidade")}`} className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">{CONTACT_EMAIL}</a>
          {" "}ou{" "}
          <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">WhatsApp 71 99122-2257</a>
          . Veja também <Link href="/termos" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link> e <Link href="/politica-privacidade" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">política de privacidade</Link>.
        </p>
      </div>
    </div>
  );
}
