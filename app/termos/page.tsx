import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { publicMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = publicMetadata({
  title: "Termos e condições | Anderson Palafoz",
  description:
    "Termos e condições das aulas, cursos, materiais e área do aluno de Anderson Palafoz, Professor de Inglês, em linguagem direta.",
  path: "/termos",
});

type Section = { title: string; paragraphs: string[]; bullets?: string[] };

const sections: Section[] = [
  {
    title: "1. Quem oferece e o que estes termos cobrem",
    paragraphs: [
      "Este site e os serviços descritos nele são oferecidos por Anderson Bacelar Palafoz, Professor de Inglês, em Salvador/BA. Contato do fornecedor: e-mail " + CONTACT_EMAIL + " e WhatsApp 71 99122-2257. Estes termos valem para as aulas particulares e em turma, os cursos e materiais vendidos ou liberados pelo site, a aula experimental, o teste de nível e o uso da área do aluno.",
      "Transparência sobre identificação fiscal e endereço: o documento fiscal (CPF ou CNPJ, conforme o regime que vier a ser definido) e o endereço completo ainda não estão publicados nesta página porque o regime de atuação está em definição com contador. Não inventamos nem exibimos número ou endereço que não esteja confirmado. Esses dados constam do contrato e da cópia entregue ao aluno (ou ao responsável) no ato da contratação e serão publicados aqui assim que o regime for definido. Antes de contratar, você pode pedir essas informações pelo e-mail ou WhatsApp acima.",
      "Ao contratar uma aula, pacote, curso ou material, ou ao usar uma conta na área do aluno, você concorda com estes termos e com a Política de Privacidade. Se algo aqui não ficar claro, pergunte antes de contratar pelo WhatsApp ou pelo e-mail " + CONTACT_EMAIL + ". Nenhuma matrícula é fechada sem confirmação de formato, dias, horários e valor.",
    ],
  },
  {
    title: "2. Aulas e formatos",
    paragraphs: [
      "As aulas vão do A1 ao B2, com duração padrão de 1 hora. Formatos: individual online (R$ 75/hora), individual presencial na residência do aluno em Salvador (R$ 100/hora) e turma online de 4 a 8 alunos, 2 aulas por semana de 1 hora (R$ 450 por aluno/mês, cerca de 8h/mês = R$ 56,25/hora, mensalidade fixa que já considera o calendário do mês). Dias e horários são combinados; nos cursos próprios, não há atendimento às terças e sábados.",
      "O resultado do aprendizado depende também da frequência, da prática entre as aulas e do ponto de partida de cada aluno. Não prometo aprovação em exame, nota ou fluência em prazo determinado.",
    ],
  },
  {
    title: "3. Aula experimental e teste de nível",
    paragraphs: [
      "O teste de nível do site é uma autoavaliação gratuita e não vale como certificado. A aula experimental é gratuita, online, de cerca de 30 minutos, sem compromisso de matrícula.",
    ],
  },
  {
    title: "4. Matrícula, pagamento, Pix, cartão e Stripe",
    paragraphs: [
      "Nenhuma matrícula é fechada sem confirmação no WhatsApp de formato, dias, horários e, na turma, próxima abertura. O pagamento é por Pix ou cartão de crédito, à escolha do aluno: pacotes são pagos antes de começar e a mensalidade da turma vence no dia 10, com lembrete pelo WhatsApp e 5 dias de carência; após a carência, as aulas ficam pausadas até a regularização. Pacotes: online 4 aulas por R$ 280 e 8 por R$ 540; presencial 4 por R$ 370 e 8 por R$ 740.",
      "Nas compras feitas pelo site (cursos e materiais), o pagamento online é processado pelo Stripe, na página segura do próprio Stripe, por cartão e, quando essa opção aparecer no checkout, também por Pix. Os dados do seu cartão são digitados nessa página do Stripe e não são recebidos nem guardados neste site. O acesso ao curso ou material é liberado depois que o Stripe confirma o pagamento; se a confirmação demorar ou falhar, fale comigo antes de pagar de novo, para não haver cobrança duplicada.",
      "Quando o Pix é combinado diretamente comigo (fora do checkout do site), confira nome e valor antes de confirmar no seu banco e guarde o comprovante. Pagamento feito para chave ou conta diferente da combinada não é reconhecido até ser localizado. Cupons e descontos só valem nas condições exibidas na compra e não se acumulam, salvo aviso contrário.",
    ],
  },
  {
    title: "5. Presencial em Salvador",
    paragraphs: [
      "A aula presencial é só individual e acontece na residência do aluno. Para endereços com deslocamento maior, em geral vale o mínimo de 2 aulas seguidas no mesmo dia, combinado antes de fechar. Bairro e condições são confirmados antes de qualquer pagamento; se o endereço não for viável, isso é dito antes.",
    ],
  },
  {
    title: "6. Falta, remarcação e atraso",
    paragraphs: [
      "Remarcação sem custo com aviso pelo WhatsApp de pelo menos 24 horas, até 2 vezes por mês no individual, com reposição em até 14 dias. Falta sem aviso, ou aviso com menos de 24 horas, conta como aula dada. Na turma, a falta não gera reposição individual, mas o aluno recebe o material da aula. Se o professor precisar faltar, a aula é reposta integralmente.",
    ],
  },
  {
    title: "7. Materiais e prazo de entrega do PDF pago",
    paragraphs: [
      "O material digital das aulas está incluído; impresso tem adicional de R$ 5 por aula. Materiais avulsos pagos da vitrine são pedidos pelo WhatsApp: eu envio o link de pagamento e, após a confirmação do pagamento, entrego o PDF por e-mail em até 1 dia útil. Se a entrega falhar ou o arquivo vier com defeito, fale comigo pelo WhatsApp ou e-mail: reenvio o arquivo ou, se não for possível entregar, devolvo o valor pago por esse material.",
    ],
  },
  {
    title: "8. Conta e área do aluno",
    paragraphs: [
      "O acesso à área do aluno é liberado após a matrícula e a análise do pedido de conta; contas novas podem ficar aguardando aprovação. A conta é pessoal e intransferível: não compartilhe sua senha nem empreste seu acesso. Você é responsável pelo que for feito com a sua conta; se suspeitar de uso indevido, avise imediatamente e troque a senha.",
      "Na área do aluno você pode acompanhar progresso, enviar atividades de Writing e gravações de Speaking, ver medalhas e pontos e exportar uma cópia dos seus dados no seu perfil. Medalhas, pontos e posição em ranking são recursos de motivação do curso: não têm valor em dinheiro, não podem ser trocados por desconto e podem ser corrigidos se houver erro ou uso indevido. O nome, os pontos e as medalhas podem aparecer no ranking visível apenas para alunos aprovados dos mesmos cursos. Participar do ranking é opcional: você pode sair dele a qualquer momento (opt-out), pelo perfil ou pedindo pelo WhatsApp ou e-mail, sem perder pontos, medalhas, acesso ou qualquer outro benefício do curso; ao sair, seu nome deixa de ser exibido no ranking. Para aluno menor de idade, o ranking só é ativado com autorização específica do responsável legal, que também pode pedir a saída a qualquer momento (seção 16).",
    ],
  },
  {
    title: "9. Uso aceitável da plataforma",
    paragraphs: ["Ao usar o site e a área do aluno, você se compromete a:"],
    bullets: [
      "informar dados verdadeiros no cadastro e manter seu contato atualizado;",
      "não tentar acessar conta, curso ou material de outra pessoa, nem burlar pagamento, aprovação ou limites do sistema;",
      "não enviar conteúdo ofensivo, ilegal ou que viole direito de outra pessoa nas atividades, mensagens ou fóruns;",
      "não usar robôs ou automações para coletar conteúdo do site ou sobrecarregar o serviço;",
      "gravar aulas ao vivo somente com consentimento prévio, específico e separado da matrícula, dado pelo professor e por cada participante (ou pelo responsável legal, se menor de idade), com finalidade, quem terá acesso e prazo de guarda informados antes da gravação. Recusar a gravação não impede a aula nem gera qualquer prejuízo, e o consentimento pode ser revogado a qualquer momento, com a exclusão da gravação, salvo obrigação legal em contrário.",
    ],
  },
  {
    title: "10. Direitos sobre materiais e sobre o que você produz",
    paragraphs: [
      "Os materiais de aula, textos, atividades, áudios e demais conteúdos do site são para o seu estudo pessoal. Você pode baixar e imprimir para uso próprio, mas não pode revender, redistribuir, publicar ou usar esse conteúdo para dar aulas ou montar outro curso sem autorização por escrito. Conteúdo de terceiros indicado no site (vídeos, textos e imagens com licença própria) continua pertencendo aos seus autores e segue a licença indicada.",
      "Os textos e áudios que você produz nas atividades continuam seus. Ao enviá-los na plataforma, você autoriza o uso deles apenas para o funcionamento do curso: correção, feedback, acompanhamento do seu progresso e registro acadêmico, conforme a Política de Privacidade. Nada do que você produz é publicado fora da plataforma sem a sua autorização.",
    ],
  },
  {
    title: "11. Ferramentas e serviços de terceiros",
    paragraphs: [
      "Alguns recursos usam serviços de terceiros de forma opcional ou ao seu toque: o vídeo do YouTube só carrega depois que você toca para assistir; a revisão automática de texto (LanguageTool), quando estiver ligada, só envia o trecho que você confirmar; a consulta de palavra no dicionário envia apenas a palavra consultada. Como esses serviços tratam dados está explicado na Política de Privacidade. Links para WhatsApp, Instagram e LinkedIn levam para fora deste site e seguem as regras de cada serviço.",
    ],
  },
  {
    title: "12. Certificado",
    paragraphs: [
      "O certificado é de curso livre de inglês, emitido por Anderson Bacelar Palafoz ao final do curso contratado. Ele não é diploma, não tem reconhecimento do MEC, não é certificação oficial de proficiência e não substitui exame reconhecido por universidades, empresas ou órgãos públicos; nenhum nível (A1–B2) indicado nele equivale a certificado oficial de proficiência.",
      "Critérios de emissão, informados no início de cada curso: conclusão da carga horária e das atividades previstas e cumprimento da frequência mínima e do aproveitamento nas atividades e avaliações do curso, quando houver. O certificado indica nome do aluno, curso e nível trabalhado, carga horária, período e data de emissão. Quem não cumprir os critérios pode pedir uma declaração de participação com a carga efetivamente cumprida. Se um certificado for emitido com erro, ele é corrigido e reemitido sem custo.",
    ],
  },
  {
    title: "13. Validade dos pacotes",
    paragraphs: [
      "Os pacotes de 4 e de 8 aulas valem por 6 meses a partir da confirmação do pagamento. Se precisar pausar por férias, doença ou imprevisto, me avise pelo WhatsApp antes do vencimento: a gente combina a prorrogação por escrito. Aulas não usadas depois do vencimento, sem prorrogação combinada, não geram reposição nem reembolso.",
    ],
  },
  {
    title: "14. Cancelamento e reembolso",
    paragraphs: [
      "Você tem direito de arrependimento em até 7 dias (art. 49 do Código de Defesa do Consumidor e Decreto nº 7.962/2013): em toda contratação feita fora do estabelecimento comercial — pelo site, WhatsApp, e-mail ou telefone — você pode desistir em até 7 dias corridos contados da contratação ou do recebimento do produto ou serviço, o que ocorrer por último. O arrependimento é incondicional: não exige justificativa, não gera multa nem custo, e vale mesmo que alguma aula já tenha sido dada, que o material já tenha sido entregue ou acessado ou que o acesso à área do aluno já tenha sido liberado.",
      "Para exercer o arrependimento, basta comunicar pelo mesmo canal usado na contratação (site, WhatsApp 71 99122-2257 ou e-mail " + CONTACT_EMAIL + "); você recebe confirmação imediata do recebimento do pedido. O estorno é integral e imediato: devolvo todos os valores pagos, pelo mesmo meio do pagamento, sem desconto de aulas dadas, material entregue ou taxas, e comunico de imediato a instituição financeira ou administradora do cartão para que a cobrança não seja lançada ou seja estornada na fatura — o prazo de o crédito aparecer na fatura depende do banco emissor, mas a providência do estorno é tomada imediatamente após o seu pedido.",
      "Passado o prazo de 7 dias corridos, vale o cancelamento comum, pelo WhatsApp ou e-mail: antes da primeira aula do pacote ou do mês da turma, o reembolso é integral; depois de começadas as aulas, devolvo proporcionalmente as aulas ainda não dadas do pacote; na turma, devolvo integralmente os meses futuros já pagos e, do mês em curso, o proporcional às aulas futuras após o pedido de cancelamento. Nesse cancelamento comum, o reembolso é feito pelo mesmo meio do pagamento, em até 10 dias úteis após a confirmação do cancelamento. Nenhuma regra desta seção limita o direito de arrependimento descrito acima.",
      "Se uma cobrança for contestada no cartão ou no banco, me avise para resolvermos primeiro pela conversa; contestação de compra já entregue e utilizada pode levar à suspensão do acesso correspondente até a regularização, sem prejuízo dos seus direitos como consumidor.",
    ],
  },
  {
    title: "15. Reajuste de preços",
    paragraphs: [
      "Os preços podem ser reajustados uma vez por ano, com aviso de pelo menos 30 dias pelo WhatsApp e nesta página. O reajuste nunca atinge pacote já pago nem mensalidade do mês vigente; na turma, ele vale a partir do mês seguinte ao aviso.",
    ],
  },
  {
    title: "16. Alunos menores de idade",
    paragraphs: [
      "Para aluno menor de 18 anos, todo o fluxo é com o responsável legal: é ele quem faz o cadastro, a matrícula e o pagamento, recebe cópia destes termos e da Política de Privacidade e acompanha as comunicações sobre horários, faltas e progresso. Antes da primeira aula, confirmamos a identidade e o vínculo do responsável e registramos o consentimento dele, de forma específica e em destaque, para o tratamento dos dados do menor, conforme o art. 14 da LGPD. Sem esse consentimento, a matrícula do menor não é concluída.",
      "São autorizações separadas do responsável, que podem ser recusadas ou revogadas sem impedir as aulas: (a) criação da conta do menor na área do aluno; (b) envio de atividades, textos e gravações de Speaking na plataforma; (c) gravação de aula ao vivo; e (d) participação no ranking interno, do qual o responsável pode retirar o menor a qualquer momento (opt-out). Recusada a gravação de Speaking, combinamos outra forma de praticar e avaliar a fala.",
      "Na aula presencial na residência, um responsável ou adulto autorizado pela família permanece no local durante toda a aula, sem exceção, inclusive para adolescentes. Se nenhum adulto estiver presente, a aula não começa (ou é interrompida) e é remarcada em comum acordo, sem contar como falta do menor.",
      "O responsável pode pedir acesso, correção, exportação ou exclusão dos dados do menor pelos canais de contato, conforme a Política de Privacidade.",
    ],
  },
  {
    title: "17. Disponibilidade do site e limites",
    paragraphs: [
      "Trabalho para manter o site e a área do aluno funcionando, mas pode haver manutenção, falha de provedor ou interrupção fora do meu controle. Se uma indisponibilidade da plataforma impedir uma aula ou atividade com prazo, combinamos reposição ou novo prazo sem prejuízo para o aluno. Nada nestes termos reduz direitos garantidos pelo Código de Defesa do Consumidor ou por outra lei aplicável.",
    ],
  },
  {
    title: "18. Autoria, fontes e uso de ferramentas de IA",
    paragraphs: [
      "Os materiais deste site são selecionados, organizados e revisados por Anderson Palafoz, que responde editorial e pedagogicamente pelo conteúdo publicado. Ferramentas digitais, incluindo inteligência artificial, podem apoiar tarefas de produção (rascunhos, variações de exercícios, ilustrações de estudo, gravações humanas e materiais licenciados creditados no próprio material), sempre com revisão humana antes da publicação ou entrega.",
      "Obra de terceiro só é usada quando própria, de domínio público ou licenciada, com registro de fonte, autor e licença e crédito quando devido. A página Autoria, fontes e uso de IA (/autoria-e-ia) detalha o processo e o canal para contestar qualquer conteúdo, com verificação e resposta em até 10 dias úteis. Trabalhos de alunos não são usados para treinar modelos de IA.",
    ],
  },
  {
    title: "19. Mudanças nestes termos e contato",
    paragraphs: [
      "Estes termos podem ser atualizados para refletir mudanças reais do serviço. Mudança que afete preço, validade ou reembolso de algo já contratado não vale para trás: continua valendo a regra vigente na sua compra. A versão atual fica sempre nesta página, com a data de atualização no topo.",
      "Dúvidas sobre estes termos: WhatsApp ou e-mail " + CONTACT_EMAIL + ". Veja também a Política de Privacidade para saber como seus dados são tratados.",
    ],
  },
];

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300"><ArrowLeft size={16} /> Voltar para a página inicial</Link>
          <PageHeader kicker="Transparência" title="Termos e condições" lede="Anderson Palafoz — Professor de Inglês. Última atualização: 26 de dezembro de 2026. Em linguagem direta, sem letra miúda escondida." />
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
          . Veja também <Link href="/planos" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">planos e preços</Link>, <Link href="/faq" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">perguntas frequentes</Link> e <Link href="/politica-privacidade" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">política de privacidade</Link> e <Link href="/acessibilidade" className="inline-touch-link font-bold text-primary hover:underline dark:text-brand-300">acessibilidade</Link>.
        </p>
      </div>
    </div>
  );
}
