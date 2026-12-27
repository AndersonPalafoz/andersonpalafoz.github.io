import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { publicMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = publicMetadata({
  title: "Autoria, fontes e uso de IA | Anderson Palafoz",
  description:
    "Como os materiais deste site são criados, revisados e creditados, como ferramentas de IA podem apoiar o trabalho e como contestar qualquer conteúdo.",
  path: "/autoria-e-ia",
});

type Section = { title: string; paragraphs: string[]; bullets?: string[] };

const sections: Section[] = [
  {
    title: "1. Quem responde pelo conteúdo",
    paragraphs: [
      "Os cursos, aulas, exercícios, textos e materiais deste site são selecionados, organizados e revisados por mim, Anderson Palafoz, professor de inglês. A responsabilidade pedagógica e editorial pelo que é publicado aqui é minha, qualquer que seja a ferramenta usada no processo de produção.",
      "Isso significa que nenhum conteúdo entra no ar só porque uma ferramenta sugeriu: eu confiro o conteúdo, o nível, a adequação ao aluno e a correção do inglês antes de publicar ou entregar.",
    ],
  },
  {
    title: "2. Como ferramentas de IA podem apoiar o trabalho",
    paragraphs: [
      "Como muitos profissionais hoje, posso usar ferramentas digitais — incluindo inteligência artificial — como apoio em tarefas como organizar rascunhos, variar exercícios, revisar formatação, gerar ilustrações de estudo ou montar moldes internos de prática. Ferramenta de apoio não substitui a autoria nem a revisão: o desenho pedagógico, a seleção do que entra, as correções e a decisão final são meus.",
      "Áudio e vídeo entregues nas aulas são gravações humanas — minha voz ou material de terceiro com licença que permite o uso ou por link/embed oficial da fonte, sempre com crédito, licença/termos e tarefa registrados — sem baixar nem redistribuir arquivo de terceiro. Voz sintética não é a aula: quando aparece, é só molde interno meu ou leitura de acessibilidade que o próprio aluno aciona sobre um texto que ele já está vendo. Imagem gerada como apoio visual é indicada no material ou no registro interno de mídia. Feedback automático de exercícios é apoio de estudo; a avaliação que vale para o aluno é a minha.",
    ],
    bullets: [
      "Trabalhos, textos e áudios de alunos não são usados para treinar modelos de IA.",
      "Dados pessoais de alunos não são enviados a ferramentas de IA para gerar material público.",
      "Se uma ferramenta sugerir algo incorreto, inadequado ou parecido demais com obra de terceiro, o conteúdo é corrigido ou descartado na revisão.",
    ],
  },
  {
    title: "3. Fontes, citações e direitos de terceiros",
    paragraphs: [
      "Quando uso obra de terceiro — imagem, áudio, vídeo, texto ou trecho de livro —, uso apenas material próprio, de domínio público, com licença que permite o uso ou por link/embed oficial da página da fonte. Mantenho registro de autor, fonte, licença/termos e tarefa pedagógica; o crédito aparece junto do material. Arquivo de terceiro acessado por link não é baixado, copiado, reupado, redistribuído nem vendido por mim.",
      "Créditos específicos de recursos do site: perguntas de quiz de cultura geral podem vir do Open Trivia Database, sob licença CC BY-SA 4.0, com crédito exibido junto do recurso; a consulta de palavra clicável pode usar Free Dictionary API, OpenDictionary, Datamuse e ConceptNet, com os créditos exibidos na própria consulta. Imagens e mídias de terceiros usadas em materiais trazem autor, fonte e licença junto do item ou no registro interno de mídia, conforme o caso.",
      "Citações curtas para fins de estudo seguem os limites da Lei de Direitos Autorais (Lei nº 9.610/1998), com indicação da fonte. Nomes de livros, editoras e exames citados neste site pertencem aos seus titulares e são mencionados apenas para referência; não há endosso dessas instituições ao meu trabalho, salvo quando dito expressamente.",
    ],
  },
  {
    title: "4. Registro de autoria e versões",
    paragraphs: [
      "Mantenho registro interno dos materiais: data de criação e de revisão, versão, fontes e licenças de mídias de terceiros e o que mudou em cada atualização relevante. Esse registro existe para responder com fatos a qualquer dúvida sobre origem de um conteúdo — e para corrigir rápido se algo estiver errado.",
    ],
  },
  {
    title: "5. Se você acredita que um conteúdo viola um direito seu",
    paragraphs: [
      "Se você é titular de um direito e acredita, de boa-fé, que algum conteúdo deste site usa sua obra sem autorização ou sem o crédito devido, fale comigo pelo e-mail " + CONTACT_EMAIL + " indicando: qual é a obra, onde ela aparece no site (link ou nome do material) e como comprovar a titularidade.",
      "Recebida a contestação, eu confirmo o recebimento, verifico o registro de autoria e de licenças e respondo em até 10 dias úteis. Se a contestação for procedente, corrijo o crédito ou removo o conteúdo, conforme o caso. Enquanto a verificação acontece, posso suspender preventivamente o acesso ao item contestado, sem que isso signifique reconhecimento de violação.",
      "Contestações de má-fé ou sem qualquer indicação verificável podem ser respondidas com o registro de autoria e, se houver prejuízo, tratadas pelos meios legais cabíveis.",
    ],
  },
  {
    title: "6. Uso dos meus materiais por alunos e terceiros",
    paragraphs: [
      "Os materiais entregues nas aulas e vendidos neste site são para estudo pessoal do aluno. Copiar, revender, publicar ou distribuir esses materiais, no todo ou em parte, sem autorização escrita, viola os direitos autorais e os Termos e condições deste site. Trechos curtos para estudo pessoal, com citação, seguem os limites da lei.",
      "Textos, áudios e respostas produzidos pelo aluno continuam sendo do aluno; eu os uso apenas para correção, acompanhamento e registro pedagógico, salvo autorização separada para divulgação.",
    ],
  },
  {
    title: "7. Atualizações desta página",
    paragraphs: [
      "Esta página pode ser atualizada para refletir mudanças reais de processo ou de ferramentas. A versão vigente é sempre a publicada aqui, com a data no topo. Dúvidas: WhatsApp ou e-mail " + CONTACT_EMAIL + ".",
    ],
  },
];

export default function AutoriaEIAPage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 pb-16 pt-10 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300"><ArrowLeft size={16} /> Voltar para a página inicial</Link>
          <PageHeader kicker="Transparência" title="Autoria, fontes e uso de IA" lede="Anderson Palafoz — Professor de Inglês. Última atualização: 27 de dezembro de 2026. Como os materiais são criados, revisados e creditados — e como contestar qualquer conteúdo." />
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
          Falar comigo:{" "}
          <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">WhatsApp</a>
          {" "}ou{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">{CONTACT_EMAIL}</a>
          . Veja também <Link href="/termos" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link> e <Link href="/politica-privacidade" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">política de privacidade</Link>.
        </p>
      </div>
    </div>
  );
}
