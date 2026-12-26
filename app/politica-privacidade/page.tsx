import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { publicMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = publicMetadata({
  title: "Política de Privacidade | Anderson Palafoz",
  description:
    "Como Anderson Palafoz, Professor de Inglês, trata dados pessoais: conta, aulas, Speaking, pagamentos Stripe/Pix, cookies, analytics e seus direitos na LGPD.",
  path: "/politica-privacidade",
});

type Section = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { caption: string; headers: string[]; rows: string[][] };
};

const sections: Section[] = [
  {
    title: "1. Quem é o responsável pelos seus dados",
    paragraphs: [
      "O responsável (controlador) pelo tratamento dos dados pessoais neste site é Anderson Bacelar Palafoz, Professor de Inglês, em Salvador/BA. O documento fiscal (CPF ou CNPJ, conforme o regime em definição com contador) e o endereço completo constam do contrato e da cópia entregue ao aluno e serão publicados nesta página e nos Termos e condições assim que o regime for definido — nenhum número ou endereço é exibido antes dessa confirmação.",
      "Canal de privacidade: para qualquer pedido sobre seus dados (acesso, correção, exclusão, revogação de consentimento etc.), escreva para " + CONTACT_EMAIL + " com o assunto \"Privacidade/LGPD\" seguido do pedido (ex.: \"Privacidade/LGPD — exclusão dos meus dados\"), ou fale pelo WhatsApp 71 99122-2257 identificando o pedido como de privacidade. É esse canal rotulado que garante o registro e o prazo de resposta da seção 13.",
      "Esta política explica, em linguagem direta, quais dados são coletados, para quê, com quem são compartilhados para o serviço funcionar, por quanto tempo ficam guardados e como você exerce seus direitos previstos na Lei Geral de Proteção de Dados (LGPD). Ela vale para visitantes, alunos, responsáveis por alunos menores de idade e professores com conta na plataforma.",
    ],
  },
  {
    title: "2. Dados de Identificação e de conta",
    paragraphs: ["Coletamos apenas o necessário para prestar o serviço educacional e gerenciar a sua conta:"],
    bullets: [
      "Dados de Identificação e contato: nome, nome social (se você informar), e-mail, telefone/WhatsApp, cidade/localização e uma breve bio, quando preenchidos no perfil. O telefone é usado para contato sobre aulas, horários e pagamentos, e não é exibido para outros alunos.",
      "Data de nascimento, somente quando ela for informada em cadastro, matrícula, ficha de turma ou importação de lista feita pela escola/professor. Ela serve para identificar o aluno, confirmar faixa etária e organizar turmas e certificados; se a data estiver errada ou não for mais necessária, você ou o responsável pode pedir correção ou exclusão.",
      "Foto de perfil (avatar), se você enviar uma.",
      "CPF, somente se você optar por preencher esse campo opcional do perfil. Ele aparece mascarado na tela, pode ser apagado por você a qualquer momento e não é exibido para outros alunos.",
      "Dados de acesso: se você entra com a conta Google, recebemos do Google o nome, o e-mail e a foto associados à conta, para identificar você; a sua senha do Google nunca é recebida por este site. Se você entra com e-mail e senha do próprio site, a senha fica guardada apenas de forma criptografada (hash), nunca em texto legível.",
      "Papel da conta (aluno, professor ou administração), situação de aprovação e datas de cadastro e de acesso, para segurança e controle de permissões.",
      "Endereço residencial, somente para aula presencial na residência do aluno ou entrega combinada, e contato de emergência (nome e telefone de pessoa indicada por você ou pelo responsável), somente quando informado para segurança durante as aulas. Saúde, acessibilidade e condição social têm inventário e regras próprias na seção 3.",
    ],
  },
  {
    title: "3. Dados sensíveis e dados de proteção reforçada (art. 11 da LGPD)",
    paragraphs: [
      "Alguns dados só são tratados com o seu consentimento específico e em destaque (art. 11, I, da LGPD), dado separadamente da matrícula, para a finalidade explicada no momento da coleta. Você pode recusar ou revogar esse consentimento a qualquer momento, sem perder o acesso às aulas; quando o dado for indispensável para uma adaptação ou para a segurança, combinamos uma alternativa com você. Esses dados têm acesso restrito ao professor e à administração autorizada, nunca aparecem no ranking, nunca são usados para publicidade e são eliminados nos prazos da seção 12.",
    ],
    bullets: [
      "Saúde: apenas o que você ou o responsável informar voluntariamente por ser relevante para a aula (por exemplo, alergia, medicação ou condição que exija cuidado em aula presencial). Não pedimos diagnóstico nem prontuário.",
      "Acessibilidade: deficiência, necessidade de adaptação, recurso de tecnologia assistiva e formato de material de que você precisa, para preparar a adaptação combinada (veja a página de Acessibilidade). Basta descrever a necessidade prática; não exigimos laudo para adaptar a aula.",
      "Emergência: nome e telefone do contato de emergência e, se você quiser informar, a orientação essencial para um atendimento urgente durante a aula. Avise a pessoa indicada de que o contato dela foi informado para essa finalidade.",
      "Endereço residencial: tratado com proteção reforçada, somente para realizar a aula presencial na sua residência ou uma entrega combinada; não é exibido para outros alunos nem usado para outra finalidade.",
      "Condição social: somente quando você solicitar benefício ou desconto de acesso social, apenas a informação necessária para avaliar o pedido, sem exposição do motivo a outros alunos e sem uso para qualquer outra finalidade.",
      "Voz nas gravações de Speaking: a gravação pode revelar características da sua voz; ela só é enviada com o consentimento separado descrito na seção 7 e nunca é usada para identificação biométrica nem para publicidade.",
    ],
  },
  {
    title: "4. Dados acadêmicos, atividades e comunicações",
    paragraphs: ["Para acompanhar o seu aprendizado, a plataforma registra:"],
    bullets: [
      "matrículas, cursos e turmas, frequência, progresso em aulas e atividades, notas, feedback do professor e certificados emitidos;",
      "textos de Writing, incluindo rascunho salvo automaticamente enquanto você escreve e as versões entregues;",
      "gravações e transcrições de Speaking (detalhes na seção 7);",
      "pontos, medalhas e sequência de estudos (gamificação). Seu nome, pontos e medalhas podem aparecer no ranking visível somente para alunos aprovados matriculados nos mesmos cursos que você; o ranking não é público na internet. Participar é opcional: você pode sair do ranking a qualquer momento (opt-out), pelo perfil ou pelo canal de privacidade, sem prejuízo de pontos, medalhas ou acesso, e seu nome deixa de ser exibido; menor de idade só entra com autorização específica do responsável legal (seção 9);",
      "mensagens enviadas pelo formulário de contato, pelo sistema de mensagens da plataforma e participações em fóruns, quando houver;",
      "suas anotações de aula e, separadamente, anotações administrativas e pedagógicas registradas pelo professor ou pela administração sobre matrícula, turma, frequência, pagamento, certificado e acompanhamento. Se uma anotação sua for excluída pela administração, fica registrado quem excluiu e quando, para você saber o que aconteceu;",
      "exportações internas em CSV ou planilha feitas pelo professor/administração para organizar alunos, presença, notas e turmas. Nessas exportações podem sair nome, e-mail, turma, presença, nota e feedback — inclusive de atividade de Speaking quando ela tiver nota/feedback. O áudio de Speaking e a transcrição não vão nesses arquivos CSV/planilha, e o CPF não sai na exportação geral de usuários;",
      "respostas do teste de nível e do pedido de aula experimental, para indicar o formato adequado e responder ao seu contato.",
    ],
  },
  {
    title: "5. Pagamentos: Stripe, Pix e cartão",
    paragraphs: [
      "Nas compras pelo site, quem processa o pagamento é o Stripe. Você digita os dados do cartão na página segura do Stripe: número do cartão, validade e código de segurança não passam por este site e não ficam guardados aqui. Quando o Pix aparece como opção no checkout, ele também é processado pelo Stripe.",
      "Do Stripe recebemos e guardamos apenas o necessário para liberar seu acesso e comprovar a compra: identificador da sessão e do pagamento, produto ou curso comprado, valor, situação (pago, pendente, reembolsado ou contestado) e o e-mail e nome informados na compra. Quando um Pix é combinado diretamente comigo, fora do site, registro na ficha do aluno o valor e a data para controle do pagamento; não guardo dados da sua conta bancária.",
      "O Stripe trata os dados de pagamento conforme a política de privacidade dele e as exigências das bandeiras e dos bancos. Para reembolso, usamos o mesmo meio do pagamento, como descrito nos Termos e condições.",
    ],
  },
  {
    title: "6. Para que usamos os dados (finalidades e bases legais)",
    paragraphs: ["Usamos seus dados somente para:"],
    bullets: [
      "criar e proteger sua conta e liberar os cursos e materiais contratados (execução do contrato);",
      "dar aulas, corrigir atividades, acompanhar progresso, emitir certificado e comunicar horários, faltas e prazos (execução do contrato);",
      "processar pagamentos, reembolsos e registros financeiros e fiscais exigidos por lei (execução do contrato e obrigação legal);",
      "responder contatos, pedidos de aula experimental e dúvidas (procedimentos preliminares ao contrato e legítimo interesse em responder quem procurou o serviço);",
      "manter a segurança da plataforma, prevenir fraude e abuso e registrar eventos administrativos (legítimo interesse e obrigação legal);",
      "entender, de forma agregada, o uso das páginas públicas (legítimo interesse, com as proteções da seção 10);",
      "recursos opcionais que dependem da sua escolha expressa, como a revisão automática de texto (consentimento, que você pode não dar ou retirar);",
      "dados sensíveis e de proteção reforçada da seção 3 — saúde, acessibilidade, emergência, endereço e condição social — somente com consentimento específico e em destaque (art. 11, I, da LGPD), para adaptação da aula, segurança e avaliação de benefício solicitado.",
    ],
  },
  {
    title: "7. Gravações de áudio (Speaking)",
    paragraphs: [
      "O microfone só é acessado quando você toca em gravar, e o navegador pede a sua permissão. Antes de enviar, você pode ouvir a prévia, regravar ou descartar; a página de treino livre não envia nem salva gravação alguma. Ao tocar em enviar, a gravação e a transcrição, quando houver, ficam guardadas em armazenamento privado.",
      "A gravação enviada só pode ser ouvida por você, pelo professor responsável e pela administração autorizada, por meio de links temporários que expiram; ela não é pública, não é usada para publicidade e não é enviada para serviço externo de análise de voz. A avaliação é do professor: não há nota automática inventada pelo sistema. O professor também pode responder com um áudio de feedback, guardado da mesma forma privada.",
      "Enviar gravação de Speaking depende de consentimento específico e separado da matrícula: ao tocar em enviar pela primeira vez, você confirma esse consentimento, que pode ser revogado a qualquer momento, com a exclusão das gravações. Recusar ou revogar não impede as aulas nem reduz nota: combinamos outra forma de praticar e avaliar a fala. O mesmo vale para gravação de aula ao vivo, que só acontece com consentimento prévio e separado de cada participante (ou do responsável legal, se menor), com finalidade, acesso e prazo de guarda informados antes.",
      "Você pode excluir suas gravações no histórico da atividade de Speaking ou pedir a exclusão pelo canal de privacidade. Para aluno menor de idade, o envio de gravações depende de autorização específica e separada do responsável legal (seção 9). Em exportação CSV/planilha de notas, pode sair apenas o registro acadêmico da atividade (título, nota/status, data e feedback do professor); a gravação em si e a transcrição não são incluídas nesse arquivo.",
    ],
  },
  {
    title: "8. Com quem os dados são compartilhados",
    paragraphs: [
      "Seus dados nunca são vendidos nem cedidos para publicidade de terceiros. Para o site funcionar, usamos prestadores que tratam dados apenas na medida necessária, cada um conforme a própria política de privacidade:",
    ],
    bullets: [
      "Vercel: hospedagem do site e métricas agregadas de páginas públicas (seção 10);",
      "Neon: banco de dados onde ficam conta, matrículas, progresso e registros acadêmicos;",
      "Supabase: armazenamento privado de arquivos, como áudios de Speaking, certificados e foto de perfil;",
      "Stripe: processamento de pagamentos por cartão e Pix no checkout (seção 5);",
      "Google: apenas se você escolher entrar com a conta Google, para autenticação; vídeos do YouTube só carregam ao seu toque (seção 11);",
      "serviço de envio de e-mail (Resend), quando o envio automático estiver ativo, para mensagens do próprio serviço, como avisos e entrega de material comprado;",
      "WhatsApp, Instagram e LinkedIn: somente quando você toca nos links e conversa por lá, nas regras de cada serviço. O que você me envia pelo WhatsApp é usado para atender você e administrar suas aulas.",
    ],
  },
  {
    title: "9. Crianças, adolescentes e o responsável legal",
    paragraphs: [
      "Aluno menor de 18 anos só é matriculado pelo responsável legal, em fluxo próprio: o responsável faz o cadastro, a matrícula e o pagamento, recebe cópia dos Termos e condições e desta política, tem identidade e vínculo confirmados e dá consentimento específico e em destaque para o tratamento dos dados do menor, no melhor interesse dele (art. 14 da LGPD). Sem esse consentimento, a matrícula não é concluída e a conta do menor não é criada.",
      "São autorizações separadas do responsável, recusáveis e revogáveis sem impedir as aulas: conta do menor na área do aluno; envio de textos e gravações de Speaking; gravação de aula ao vivo; e participação no ranking interno, do qual o responsável pode retirar o menor a qualquer momento (opt-out). Na aula presencial, um responsável ou adulto autorizado permanece no local durante toda a aula, sem exceção.",
      "Não direcionamos publicidade a menores nem pedimos ao menor dados além dos necessários para as aulas. O responsável pode, a qualquer momento, pedir acesso aos dados do menor, correção, exportação, exclusão da conta ou esclarecimentos, pelos canais de contato; para proteger o menor, podemos confirmar a identidade e o vínculo de quem pede. Se identificarmos cadastro de menor sem autorização do responsável, a conta pode ser suspensa até a regularização.",
    ],
  },
  {
    title: "10. Cookies, armazenamento local e analytics",
    paragraphs: [
      "Usamos cookies essenciais para manter sua sessão com segurança e registrar que você viu o aviso de cookies (esse registro fica no seu navegador por até 1 ano). Preferências como tema claro/escuro, lista de vocabulário, rascunhos locais e ajustes da área do aluno ficam no armazenamento local do seu próprio aparelho; apagar os dados do navegador remove essas preferências e pode encerrar sua sessão.",
      "As métricas de navegação e desempenho são do Vercel Web Analytics e Speed Insights e medem, de forma agregada, visualizações das páginas públicas e cliques em botões como WhatsApp e cursos. Esse serviço não usa cookies de publicidade, e a configuração do site exclui as áreas privadas (aluno, professor e administração) e remove parâmetros da URL antes de enviar o evento, para não expor identificadores. Não usamos cookies de publicidade nem rastreamento entre sites. Fechar o aviso só esconde o aviso (cookie site-cookie-consent, até 1 ano); a medição agregada não depende de aceite, mas respeitamos os sinais Do Not Track e Global Privacy Control do seu navegador: com eles ligados, nada é medido. Você também pode bloquear cookies e scripts nas configurações do navegador, sabendo que isso pode afetar o login.",
    ],
  },
  {
    title: "11. APIs e recursos externos opcionais (opt-in)",
    paragraphs: ["Alguns recursos de estudo consultam serviços externos. O que sai do site em cada caso é o mínimo possível:"],
    bullets: [
      "Revisão automática de texto (LanguageTool): fica desligada por padrão. Mesmo quando ligada no servidor, ela só funciona se você confirmar expressamente o envio naquele texto; nesse caso, somente o trecho confirmado (com limite de tamanho) é enviado ao LanguageTool para apontar possíveis erros. Sem a sua confirmação, nenhum texto sai do site. Não coloque dados pessoais sensíveis no trecho enviado.",
      "Vídeo do YouTube: nada do Google carrega até você tocar para assistir. Ao tocar, o vídeo abre no reprodutor do YouTube (modo de privacidade reforçada) e o Google passa a tratar dados conforme a política dele.",
      "Dicionário ao tocar numa palavra: é enviada apenas a palavra consultada ao serviço de dicionário, sem identificar você.",
      "Quiz cultural, frase do dia e imagens licenciadas: o servidor busca esse conteúdo em fontes abertas (Open Trivia Database, Tatoeba e Wikimedia Commons) sem enviar dados seus.",
    ],
  },
  {
    title: "12. Por quanto tempo guardamos (retenção)",
    paragraphs: [
      "Os prazos abaixo são máximos: o dado é eliminado ou anonimizado antes, assim que a finalidade terminar ou você exercer um direito que imponha a eliminação. A única exceção é o que a lei manda conservar (por exemplo, registro fiscal e de pagamento) ou o que for necessário para defesa de direitos em processo ou reclamação em andamento; nesses casos, o dado fica com acesso restrito, só para essa finalidade, e explicamos no seu pedido o que ficou guardado e por quê. Cópias de segurança (backups) são sobrescritas no ciclo normal, em até 90 dias após a eliminação na base principal.",
    ],
    table: {
      caption: "Prazos máximos de retenção por categoria de dado",
      headers: ["Categoria", "Prazo máximo", "Marco inicial"],
      rows: [
        ["Conta, perfil e contato (nome, e-mail, telefone, foto, CPF opcional)", "Enquanto a conta estiver ativa e por até 12 meses após o encerramento ou a última atividade", "Encerramento da conta ou última atividade"],
        ["Dados acadêmicos (matrícula, frequência, progresso, notas, Writing, feedback)", "Até 2 anos após a conclusão ou o encerramento do curso", "Conclusão ou encerramento do curso"],
        ["Registro mínimo de certificado (nome, curso, carga, data e código de verificação)", "Até 5 anos após a emissão, para verificação de autenticidade", "Emissão do certificado"],
        ["Gravações e transcrições de Speaking e áudios de feedback", "Até a sua exclusão ou 12 meses após o feedback da atividade, o que ocorrer primeiro", "Feedback da atividade"],
        ["Pagamentos e registros fiscais (identificadores e comprovantes recebidos do Stripe/Pix, valores)", "Até 5 anos após a transação", "Data da transação"],
        ["Contato, teste de nível e pedido de aula experimental sem matrícula", "Até 12 meses após o último contato", "Último contato"],
        ["Dados sensíveis e de proteção reforçada (saúde, acessibilidade, emergência, endereço, condição social)", "Somente enquanto durar a finalidade ou o vínculo ativo; eliminação em até 30 dias após o fim da finalidade ou a revogação do consentimento", "Fim da finalidade ou revogação"],
        ["Registros de segurança e eventos administrativos (logs)", "Até 12 meses", "Data do registro"],
        ["Cookie do aviso de cookies e preferências no seu aparelho", "Até 1 ano, ou até você apagar os dados do navegador", "Registro no navegador"],
        ["Dados de aluno menor de idade", "Os mesmos prazos acima, contados do encerramento do vínculo; o responsável pode pedir a eliminação antes, a qualquer momento", "Encerramento do vínculo"],
      ],
    },
  },
  {
    title: "13. Seus direitos: acesso, exportação, correção e exclusão",
    paragraphs: [
      "Na LGPD (art. 18), você pode pedir: confirmação de que tratamos seus dados; acesso a eles; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados fora da lei; portabilidade a outro fornecedor; eliminação dos dados tratados com consentimento; informação sobre com quem compartilhamos; informação sobre a possibilidade de não consentir e as consequências; revogação do consentimento; e oposição a tratamento feito sem consentimento em desacordo com a lei. Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).",
      "Como pedir e prazos: use o canal de privacidade da seção 1 (e-mail " + CONTACT_EMAIL + " com assunto \"Privacidade/LGPD\", ou WhatsApp 71 99122-2257 identificando o pedido como de privacidade). Confirmamos o recebimento em até 2 dias úteis e respondemos de forma substantiva em até 15 dias corridos contados do pedido, com a confirmação/acesso em formato simplificado de imediato quando possível e a declaração completa dentro desse prazo. Correção, eliminação, revogação de consentimento e saída do ranking (opt-out) são efetivadas dentro do mesmo prazo, e a resposta indica o que foi feito e, se algo precisar ficar guardado por obrigação legal ou defesa de direitos, o quê e por quê. Para proteger você, podemos confirmar sua identidade antes de entregar ou excluir dados; pedido feito por responsável legal de menor segue o mesmo prazo.",
      "Parte disso você faz direto na plataforma: no seu perfil, o botão Exportar meus dados baixa um arquivo com os dados da sua conta (perfil, matrículas, progresso, atividades, transcrições e feedbacks de Speaking, medalhas, pontos e certificados). Por segurança, esse arquivo não inclui senha, links temporários de áudio nem dados de outras pessoas.",
      "Também no perfil, você pode solicitar a exclusão da conta digitando a confirmação pedida. A solicitação não apaga a conta na hora: ela é registrada e analisada pela administração, e a conta continua ativa até a exclusão ser efetivada. Antes de efetivar, podemos confirmar sua identidade e verificar se há aula, pagamento ou obrigação pendente; dados que a lei exige conservar são mantidos apenas para essa finalidade, e explicamos isso na resposta. Para os demais pedidos, use o canal de privacidade da seção 1.",
    ],
  },
  {
    title: "14. Segurança e transferência internacional",
    paragraphs: [
      "Aplicamos medidas como acesso restrito por papel (aluno, professor e administração), senha guardada com hash, CPF mascarado na tela, arquivos privados com links temporários e registro de eventos administrativos. Nenhum sistema é totalmente imune a incidentes: se ocorrer um incidente de segurança relevante com seus dados, você e a ANPD serão comunicados conforme a LGPD.",
      "Alguns prestadores citados nesta política podem processar dados em servidores fora do Brasil. Nesses casos, a transferência segue as salvaguardas previstas na LGPD e nos contratos e políticas desses prestadores, sempre limitada ao necessário para o serviço funcionar.",
    ],
  },
  {
    title: "15. Mudanças nesta política e contato",
    paragraphs: [
      "Esta política pode ser atualizada quando o serviço mudar de verdade: novo recurso, novo prestador ou nova regra de retenção. A versão vigente fica sempre nesta página, com a data no topo; mudança relevante para alunos ativos também é comunicada pelos canais habituais de contato.",
      "Dúvidas ou pedidos sobre seus dados: canal de privacidade — e-mail " + CONTACT_EMAIL + " com assunto \"Privacidade/LGPD\" ou WhatsApp 71 99122-2257. Veja também a página de Acessibilidade para pedir adaptação de aula ou material.",
    ],
  },
];

export default function PoliticaPrivacidadePage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300">
            <ArrowLeft size={16} /> Voltar para a página inicial
          </Link>
          <PageHeader
            kicker="Transparência e Segurança"
            title="Política de Privacidade"
            lede="Anderson Palafoz — Professor de Inglês. Última atualização: 26 de dezembro de 2026."
          />
        </div>

        <div className="surface-card p-6 sm:p-10">
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-2xl font-bold text-foreground">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)} className="text-base leading-7 text-muted-foreground">{paragraph}</p>
                ))}
                {section.table ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[36rem] border-collapse text-left text-base leading-7 text-muted-foreground">
                      <caption className="pb-2 text-left font-semibold text-foreground">{section.table.caption}</caption>
                      <thead>
                        <tr>
                          {section.table.headers.map((header) => (
                            <th key={header} scope="col" className="border-b-2 border-border px-3 py-2 font-bold text-foreground">{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row[0]}>
                            {row.map((cell, index) =>
                              index === 0 ? (
                                <th key={cell} scope="row" className="border-b border-border px-3 py-2 align-top font-semibold text-foreground">{cell}</th>
                              ) : (
                                <td key={cell} className="border-b border-border px-3 py-2 align-top">{cell}</td>
                              ),
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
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
          Dúvidas sobre seus dados? Fale pela{" "}
          <Link href="/contato" className="font-bold text-primary hover:underline dark:text-brand-300">página de contato</Link>, pelo{" "}
          <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline dark:text-brand-300">WhatsApp</a>{" "}
          ou pelo e-mail{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold text-primary hover:underline dark:text-brand-300">{CONTACT_EMAIL}</a>.
          Veja também os <Link href="/termos" className="font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link> e a <Link href="/acessibilidade" className="font-bold text-primary hover:underline dark:text-brand-300">declaração de acessibilidade</Link>.
        </p>
      </div>
    </div>
  );
}
