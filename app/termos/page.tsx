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

type Section = { title: string; paragraphs: string[]; bullets?: string[]; extra?: string[] };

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
      "As aulas vão do básico ao intermediário, com duração padrão de 1 hora. Formatos: individual online (R$ 75/hora), individual presencial na residência do aluno em Salvador (R$ 100/hora) e turma online de 4 a 6 alunos, 2 aulas por semana de 1 hora (R$ 450 por aluno/mês). A mensalidade da turma cobre no mínimo 8 aulas de 1 hora por mês (R$ 450 ÷ 8 = R$ 56,25/hora): se o calendário do mês, um feriado ou um cancelamento do professor deixar o mês com menos de 8 aulas oferecidas, a aula que faltar é reposta em data combinada com a turma ou abatida proporcionalmente da mensalidade seguinte — e, se o aluno encerrar o curso antes da reposição ou do abatimento, o valor proporcional é devolvido. Falta do aluno a aula oferecida não gera reposição nem abatimento (seção 6), mas o material da aula é entregue. Dias e horários são combinados; nos cursos próprios, não há atendimento às terças e sábados.",
      "A aula online (individual, turma e experimental) acontece por videochamada no WhatsApp ou no Google Meet, conforme combinado antes da aula; o link ou a chamada é enviado pelo canal combinado. Você não precisa comprar programa para participar. Se a conexão ou a plataforma falhar de um dos lados e a aula não puder acontecer ou for interrompida de forma relevante, combinamos a reposição do tempo perdido sem custo e sem contar como falta do aluno.",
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
      "Nenhuma matrícula é fechada sem confirmação no WhatsApp de formato, dias, horários e, na turma, próxima abertura. O pagamento é por Pix ou cartão de crédito, à escolha do aluno: pacotes são pagos antes de começar e a mensalidade da turma vence no dia 10, com lembrete pelo WhatsApp e 5 dias de carência; após a carência, as aulas ficam pausadas até a regularização. Pacotes: online 4 aulas por R$ 280 e 8 por R$ 520; presencial 4 por R$ 370 e 8 por R$ 700. Preço total é o exibido antes da confirmação da compra ou da matrícula, já com o desconto de pacote quando houver; nenhum valor além do exibido é cobrado pelo professor.",
      "Parcelamento só existe se a página de pagamento do Stripe exibir essa opção para aquela compra: nesse caso, confira no Stripe o número de parcelas, o valor de cada uma e o total antes de confirmar. O professor não cobra juros pelo parcelamento; o banco emissor do seu cartão pode cobrar encargos próprios conforme o contrato do seu cartão, fora do controle do professor — se o total exibido no Stripe não for o combinado, não confirme e fale comigo antes de pagar.",
      "Atraso não gera multa nem juros de mora cobrados pelo professor. Depois dos 5 dias de carência da turma, as aulas ficam pausadas até a regularização, sem dupla cobrança: o período pausado não gera nova mensalidade nem cobrança repetida pela mesma aula ou pelo mesmo mês, e ao regularizar você paga apenas o valor em aberto, retomando as aulas a partir daí; se preferir encerrar em vez de regularizar, vale o cancelamento da seção 14, com devolução proporcional do que já tiver sido pago e não utilizado.",
      "Não há renovação automática: pacote não se renova sozinho, mensalidade da turma não é debitada automaticamente e Pix Automático ou débito recorrente só são usados se você aceitar separadamente, de forma expressa, em aceite próprio e cancelável a qualquer momento pelos canais de contato ou no seu banco, sem multa pelo cancelamento do débito. Sem esse aceite separado, cada pagamento é feito por você, mês a mês ou pacote a pacote.",
      "Nas compras feitas pelo site (cursos e materiais), o pagamento online é processado pelo Stripe, na página segura do próprio Stripe, por cartão e, quando essa opção aparecer no checkout, também por Pix. Os dados do seu cartão são digitados nessa página do Stripe e não são recebidos nem guardados neste site. O acesso ao curso ou material é liberado depois que o Stripe confirma o pagamento; se a confirmação demorar ou falhar, fale comigo antes de pagar de novo, para não haver cobrança duplicada.",
      "Quando o Pix é combinado diretamente comigo (fora do checkout do site), confira nome e valor antes de confirmar no seu banco e guarde o comprovante. Pagamento feito para chave ou conta diferente da combinada não é reconhecido até ser localizado.",
      "Cupons e condições especiais são pessoais e intransferíveis e só valem nas condições informadas antes da compra (formato, validade e, quando houver, tempo mínimo de permanência no plano com desconto), sem acúmulo com outro desconto salvo aviso contrário. Se você sair antes do tempo de permanência combinado, o desconto deixa de valer dali em diante, sem multa e sem cobrança retroativa da diferença dos meses já cursados com o desconto. Quando a condição especial depender de critério social, a análise é sigilosa: o que você informar ou apresentar para isso não é divulgado a outros alunos, à turma ou a terceiros, não aparece em certificado, ranking ou material, e recusar ou não se enquadrar não gera constrangimento nem impede a matrícula nas condições normais. O código do cupom é digitado somente na página segura do Stripe e não deve ser compartilhado.",
      "Documento fiscal e recibo: você recebe o contrato ou a confirmação da contratação e o comprovante/recibo do pagamento. Como o regime de atuação ainda está em definição com contador (seção 1), não prometo a emissão de NFS-e nem de outro documento fiscal específico antes de esse regime ser definido; definido o regime, o documento fiscal cabível passa a ser emitido conforme a lei aplicável, pedindo só os dados necessários para isso. Se você precisa de um documento específico para reembolso pelo seu empregador ou outra finalidade, pergunte antes de contratar o que pode ser emitido hoje, para decidir com a informação completa.",
    ],
  },
  {
    title: "5. Presencial em Salvador",
    paragraphs: [
      "A aula presencial é só individual e acontece na residência do aluno. Para endereços com deslocamento maior, em geral vale o mínimo de 2 aulas seguidas no mesmo dia, combinado antes de fechar. Bairro e condições são confirmados antes de qualquer pagamento; se o endereço não for viável, isso é dito antes.",
      "Segurança no presencial: o endereço é usado só para a aula e não é divulgado a terceiros. A aula acontece em ambiente adequado e seguro para os dois lados; para aluno menor de idade, um responsável ou adulto autorizado permanece no local durante toda a aula (seção 16). Se houver risco ou condição que impeça a aula com segurança — por exemplo, local sem condições mínimas, animal solto que ofereça risco ou situação de violência ou constrangimento — qualquer dos lados pode interromper ou não iniciar a aula, que é remarcada em comum acordo sem contar como falta de quem interrompeu por segurança. Em emergência de saúde durante a aula, a prioridade é acionar ajuda e a família ou o contato indicado pelo aluno.",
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
      "O material digital das aulas está incluído; impresso tem adicional de R$ 5 por aula. Materiais avulsos pagos da vitrine podem ser comprados pelo carrinho do site, com pagamento seguro processado pelo Stripe (Pix ou cartão, conforme as opções exibidas no checkout), ou pedidos pelo WhatsApp quando o item ainda não estiver disponível no carrinho. Confirmado o pagamento, entrego o PDF por e-mail ou libero o acesso na área do aluno em até 1 dia útil. Se a entrega falhar ou o arquivo vier com defeito, fale comigo pelo WhatsApp ou e-mail: reenvio o arquivo ou, se não for possível entregar, devolvo o valor pago por esse material.",
    ],
  },
  {
    title: "8. Conta e área do aluno",
    paragraphs: [
      "O acesso à área do aluno é liberado após a matrícula e a análise do pedido de conta; contas novas podem ficar aguardando aprovação. A conta é pessoal e intransferível: não compartilhe sua senha nem empreste seu acesso. Você é responsável pelo que for feito com a sua conta; se suspeitar de uso indevido, avise imediatamente e troque a senha.",
      "Na área do aluno você pode acompanhar progresso, enviar atividades de Writing e gravações de Speaking, ver medalhas e pontos e exportar uma cópia dos seus dados no seu perfil. Medalhas e pontos são recursos de motivação do curso: não têm valor em dinheiro, não podem ser trocados por desconto e podem ser corrigidos se houver erro ou uso indevido. O ranking entre alunos está atualmente desligado e nenhum nome é exibido em ranking. Se ele for ativado no futuro, será opcional, visível apenas para alunos aprovados dos mesmos cursos, com saída a qualquer momento (opt-out) pelo perfil ou por WhatsApp/e-mail, sem perda de pontos, medalhas ou acesso; para menor de idade, só com autorização específica do responsável legal (seção 16).",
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
    extra: [
      "Imagem, voz e depoimento: foto, vídeo, voz, nome ou depoimento de aluno só são usados em site, rede social, material de divulgação ou qualquer canal público com consentimento prévio, específico e separado da matrícula, indicando onde será usado e por quanto tempo; para menor de idade, quem consente é o responsável legal. Recusar não impede matrícula, aula ou certificado nem gera qualquer prejuízo, e o consentimento pode ser revogado a qualquer momento, com a retirada do uso dali em diante. Depoimento só é publicado no texto aprovado por você, sem edição que mude o sentido do que você disse.",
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
      "Verificação pública mínima: cada certificado tem um código de autenticidade que pode ser conferido na página de verificação do site (/verificar). Essa página mostra só o necessário para conferir a autenticidade — nome do titular, curso, nível, data de emissão, código e se o certificado está válido ou revogado — e não exibe CPF, endereço, contato, nota, frequência nem dados de pagamento. Quem recebe o código ou o QR Code consegue ver essa página e baixar o PDF do certificado, então compartilhe o código só com quem você quer que confira o documento. Se você encontrar erro no certificado ou na página de verificação, peça a correção pelos canais de contato, sem custo.",
    ],
  },
  {
    title: "13. Validade dos pacotes",
    paragraphs: [
      "O pacote de 4 aulas vale por 90 dias e o de 8 aulas vale por 180 dias, contados da confirmação do pagamento. Essa é a mesma regra do contrato entregue ao aluno: se algum documento ou página antiga indicar prazo diferente, vale a regra mais favorável a você, e a divergência é corrigida a seu pedido. Se precisar pausar por férias, doença ou imprevisto, me avise pelo WhatsApp: a gente combina a prorrogação por escrito, e o prazo fica suspenso durante a pausa combinada.",
      "Vencido o prazo, o saldo não se perde por inteiro: as aulas pagas e não dadas (descontadas apenas as aulas dadas e as faltas que contam como aula dada pela seção 6) viram crédito proporcional ao valor pago por aula, que você pode usar para remarcar as aulas restantes em novo prazo combinado, abater de um novo pacote ou mensalidade, ou pedir de volta em dinheiro pelo mesmo meio do pagamento. Nunca há perda total do valor pago só pelo vencimento do pacote, e nenhuma multa é descontada desse crédito. Isso não limita o direito de arrependimento e o cancelamento da seção 14.",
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
    title: "19. Reclamação, cobrança respeitosa e canal acessível",
    paragraphs: [
      "Se algo der errado, você pode reclamar primeiro comigo pelo WhatsApp 71 99122-2257 ou pelo e-mail " + CONTACT_EMAIL + ", sem custo, e eu confirmo o recebimento e respondo com a solução ou o prazo dela. Você não precisa esgotar esse contato direto para procurar os órgãos de defesa do consumidor: pode reclamar também no PROCON-BA (Programa de Proteção e Defesa do Consumidor da Bahia) e na plataforma consumidor.gov.br, do Governo Federal, além dos demais canais previstos em lei.",
      "Cobrança, quando houver valor em aberto, é feita de forma respeitosa e discreta: lembrete pelo canal combinado, em horário razoável, sem constrangimento, sem ameaça, sem exposição a terceiros, à turma ou à família e sem contato repetido de forma abusiva. Se você contestar um valor, a cobrança daquele valor fica pausada até a conferência e a resposta, sem prejuízo das aulas já pagas.",
      "Canal acessível e atendimento à pessoa idosa: quem tiver dificuldade com texto, tela ou aplicativo pode tratar de matrícula, pagamento, cancelamento e reclamação por áudio ou ligação pelo WhatsApp, pedir as informações em linguagem simples e com letra maior, indicar um familiar ou representante autorizado para acompanhar a conversa e ter prioridade de atendimento quando a lei garantir. Pedir esse apoio não gera custo nem muda preço ou condição do curso. A página de acessibilidade do site (/acessibilidade) reúne os canais e recursos disponíveis.",
    ],
  },
  {
    title: "20. Mudanças nestes termos e contato",
    paragraphs: [
      "Estes termos podem ser atualizados para refletir mudanças reais do serviço. Mudança que afete preço, validade ou reembolso de algo já contratado não vale para trás: continua valendo a regra vigente na sua compra. A versão atual fica sempre nesta página, com número de versão e data de atualização no topo.",
      "Dúvidas sobre estes termos: WhatsApp ou e-mail " + CONTACT_EMAIL + ". Veja também a Política de Privacidade para saber como seus dados são tratados.",
    ],
  },
];

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 pb-16 pt-10 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300"><ArrowLeft size={16} /> Voltar para a página inicial</Link>
          <PageHeader kicker="Transparência" title="Termos e condições" lede="Anderson Palafoz — Professor de Inglês. Versão 1.1 — última atualização: 27 de dezembro de 2026. Em linguagem direta, sem letra miúda escondida." />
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
                {section.extra?.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)} className="text-base leading-7 text-muted-foreground">{paragraph}</p>
                ))}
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
