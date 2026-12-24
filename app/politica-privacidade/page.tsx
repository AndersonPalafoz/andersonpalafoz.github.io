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

type Section = { title: string; paragraphs: string[]; bullets?: string[] };

const sections: Section[] = [
  {
    title: "1. Quem é o responsável pelos seus dados",
    paragraphs: [
      "O responsável (controlador) pelo tratamento dos dados pessoais neste site é Anderson Palafoz, Professor de Inglês, em Salvador, Bahia. É comigo que você fala sobre qualquer assunto desta política, pelo e-mail " + CONTACT_EMAIL + ", pelo WhatsApp ou pela página de contato do site.",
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
    ],
  },
  {
    title: "3. Dados acadêmicos, atividades e comunicações",
    paragraphs: ["Para acompanhar o seu aprendizado, a plataforma registra:"],
    bullets: [
      "matrículas, cursos e turmas, frequência, progresso em aulas e atividades, notas, feedback do professor e certificados emitidos;",
      "textos de Writing, incluindo rascunho salvo automaticamente enquanto você escreve e as versões entregues;",
      "gravações e transcrições de Speaking (detalhes na seção 6);",
      "pontos, medalhas e sequência de estudos (gamificação). Seu nome, pontos e medalhas podem aparecer no ranking visível somente para alunos aprovados matriculados nos mesmos cursos que você; o ranking não é público na internet;",
      "mensagens enviadas pelo formulário de contato, pelo sistema de mensagens da plataforma e participações em fóruns, quando houver;",
      "suas anotações de aula e, separadamente, anotações administrativas e pedagógicas registradas pelo professor ou pela administração sobre matrícula, turma, frequência, pagamento, certificado e acompanhamento. Se uma anotação sua for excluída pela administração, fica registrado quem excluiu e quando, para você saber o que aconteceu;",
      "exportações internas em CSV ou planilha feitas pelo professor/administração para organizar alunos, presença, notas e turmas. Nessas exportações podem sair nome, e-mail, turma, presença, nota e feedback — inclusive de atividade de Speaking quando ela tiver nota/feedback. O áudio de Speaking e a transcrição não vão nesses arquivos CSV/planilha, e o CPF não sai na exportação geral de usuários;",
      "respostas do teste de nível e do pedido de aula experimental, para indicar o formato adequado e responder ao seu contato.",
    ],
  },
  {
    title: "4. Pagamentos: Stripe, Pix e cartão",
    paragraphs: [
      "Nas compras pelo site, quem processa o pagamento é o Stripe. Você digita os dados do cartão na página segura do Stripe: número do cartão, validade e código de segurança não passam por este site e não ficam guardados aqui. Quando o Pix aparece como opção no checkout, ele também é processado pelo Stripe.",
      "Do Stripe recebemos e guardamos apenas o necessário para liberar seu acesso e comprovar a compra: identificador da sessão e do pagamento, produto ou curso comprado, valor, situação (pago, pendente, reembolsado ou contestado) e o e-mail e nome informados na compra. Quando um Pix é combinado diretamente comigo, fora do site, registro na ficha do aluno o valor e a data para controle do pagamento; não guardo dados da sua conta bancária.",
      "O Stripe trata os dados de pagamento conforme a política de privacidade dele e as exigências das bandeiras e dos bancos. Para reembolso, usamos o mesmo meio do pagamento, como descrito nos Termos e condições.",
    ],
  },
  {
    title: "5. Para que usamos os dados (finalidades e bases legais)",
    paragraphs: ["Usamos seus dados somente para:"],
    bullets: [
      "criar e proteger sua conta e liberar os cursos e materiais contratados (execução do contrato);",
      "dar aulas, corrigir atividades, acompanhar progresso, emitir certificado e comunicar horários, faltas e prazos (execução do contrato);",
      "processar pagamentos, reembolsos e registros financeiros e fiscais exigidos por lei (execução do contrato e obrigação legal);",
      "responder contatos, pedidos de aula experimental e dúvidas (procedimentos preliminares ao contrato e legítimo interesse em responder quem procurou o serviço);",
      "manter a segurança da plataforma, prevenir fraude e abuso e registrar eventos administrativos (legítimo interesse e obrigação legal);",
      "entender, de forma agregada, o uso das páginas públicas (legítimo interesse, com as proteções da seção 9);",
      "recursos opcionais que dependem da sua escolha expressa, como a revisão automática de texto (consentimento, que você pode não dar ou retirar).",
    ],
  },
  {
    title: "6. Gravações de áudio (Speaking)",
    paragraphs: [
      "O microfone só é acessado quando você toca em gravar, e o navegador pede a sua permissão. Antes de enviar, você pode ouvir a prévia, regravar ou descartar; a página de treino livre não envia nem salva gravação alguma. Ao tocar em enviar, a gravação e a transcrição, quando houver, ficam guardadas em armazenamento privado.",
      "A gravação enviada só pode ser ouvida por você, pelo professor responsável e pela administração autorizada, por meio de links temporários que expiram; ela não é pública, não é usada para publicidade e não é enviada para serviço externo de análise de voz. A avaliação é do professor: não há nota automática inventada pelo sistema. O professor também pode responder com um áudio de feedback, guardado da mesma forma privada.",
      "Você pode excluir suas gravações no histórico da atividade de Speaking ou pedir a exclusão pelos canais de contato. Para aluno menor de idade, o envio de gravações faz parte das atividades autorizadas pelo responsável legal (seção 8). Em exportação CSV/planilha de notas, pode sair apenas o registro acadêmico da atividade (título, nota/status, data e feedback do professor); a gravação em si e a transcrição não são incluídas nesse arquivo.",
    ],
  },
  {
    title: "7. Com quem os dados são compartilhados",
    paragraphs: [
      "Seus dados nunca são vendidos nem cedidos para publicidade de terceiros. Para o site funcionar, usamos prestadores que tratam dados apenas na medida necessária, cada um conforme a própria política de privacidade:",
    ],
    bullets: [
      "Vercel: hospedagem do site e métricas agregadas de páginas públicas (seção 9);",
      "Neon: banco de dados onde ficam conta, matrículas, progresso e registros acadêmicos;",
      "Supabase: armazenamento privado de arquivos, como áudios de Speaking, certificados e foto de perfil;",
      "Stripe: processamento de pagamentos por cartão e Pix no checkout (seção 4);",
      "Google: apenas se você escolher entrar com a conta Google, para autenticação; vídeos do YouTube só carregam ao seu toque (seção 10);",
      "serviço de envio de e-mail (Resend), quando o envio automático estiver ativo, para mensagens do próprio serviço, como avisos e entrega de material comprado;",
      "WhatsApp, Instagram e LinkedIn: somente quando você toca nos links e conversa por lá, nas regras de cada serviço. O que você me envia pelo WhatsApp é usado para atender você e administrar suas aulas.",
    ],
  },
  {
    title: "8. Crianças, adolescentes e o responsável legal",
    paragraphs: [
      "Aluno menor de 18 anos só é matriculado com autorização do responsável legal, que faz ou autoriza o pagamento e acompanha horários, faltas e progresso. A conta do menor na área do aluno, o envio de textos e gravações de Speaking e a participação no ranking interno do curso fazem parte dessa autorização.",
      "Não direcionamos publicidade a menores nem pedimos ao menor dados além dos necessários para as aulas. O responsável pode, a qualquer momento, pedir acesso aos dados do menor, correção, exportação, exclusão da conta ou esclarecimentos, pelos canais de contato; para proteger o menor, podemos confirmar a identidade e o vínculo de quem pede. Se identificarmos cadastro de menor sem autorização do responsável, a conta pode ser suspensa até a regularização.",
    ],
  },
  {
    title: "9. Cookies, armazenamento local e analytics",
    paragraphs: [
      "Usamos cookies essenciais para manter sua sessão com segurança e registrar que você viu o aviso de cookies (esse registro fica no seu navegador por até 1 ano). Preferências como tema claro/escuro, lista de vocabulário, rascunhos locais e ajustes da área do aluno ficam no armazenamento local do seu próprio aparelho; apagar os dados do navegador remove essas preferências e pode encerrar sua sessão.",
      "As métricas de navegação e desempenho são do Vercel Web Analytics e Speed Insights e medem, de forma agregada, visualizações das páginas públicas e cliques em botões como WhatsApp e cursos. Esse serviço não usa cookies de publicidade, e a configuração do site exclui as áreas privadas (aluno, professor e administração) e remove parâmetros da URL antes de enviar o evento, para não expor identificadores. Não usamos cookies de publicidade nem rastreamento entre sites. Fechar o aviso só esconde o aviso (cookie site-cookie-consent, até 1 ano); a medição agregada não depende de aceite, mas respeitamos os sinais Do Not Track e Global Privacy Control do seu navegador: com eles ligados, nada é medido. Você também pode bloquear cookies e scripts nas configurações do navegador, sabendo que isso pode afetar o login.",
    ],
  },
  {
    title: "10. APIs e recursos externos opcionais (opt-in)",
    paragraphs: ["Alguns recursos de estudo consultam serviços externos. O que sai do site em cada caso é o mínimo possível:"],
    bullets: [
      "Revisão automática de texto (LanguageTool): fica desligada por padrão. Mesmo quando ligada no servidor, ela só funciona se você confirmar expressamente o envio naquele texto; nesse caso, somente o trecho confirmado (com limite de tamanho) é enviado ao LanguageTool para apontar possíveis erros. Sem a sua confirmação, nenhum texto sai do site. Não coloque dados pessoais sensíveis no trecho enviado.",
      "Vídeo do YouTube: nada do Google carrega até você tocar para assistir. Ao tocar, o vídeo abre no reprodutor do YouTube (modo de privacidade reforçada) e o Google passa a tratar dados conforme a política dele.",
      "Dicionário ao tocar numa palavra: é enviada apenas a palavra consultada ao serviço de dicionário, sem identificar você.",
      "Quiz cultural, frase do dia e imagens licenciadas: o servidor busca esse conteúdo em fontes abertas (Open Trivia Database, Tatoeba e Wikimedia Commons) sem enviar dados seus.",
    ],
  },
  {
    title: "11. Por quanto tempo guardamos (retenção)",
    paragraphs: [
      "Guardamos seus dados enquanto a sua conta estiver ativa e enquanto forem necessários para as aulas, o acompanhamento pedagógico e o cumprimento do contrato. Registros de pagamento (inclusive os identificadores e comprovantes recebidos do Stripe/Pix), certificado e outros documentos que a lei manda conservar podem ser mantidos pelo período necessário para fins fiscais, contábeis e de defesa de direitos, mesmo depois do encerramento da conta, com acesso restrito. Não prometemos aqui um prazo único para esses registros, porque ele depende do tipo de documento e da obrigação aplicável; em um pedido de exclusão, analisamos o seu caso, excluímos o que pode ser excluído e explicamos o que precisar ficar guardado e por quê, respeitados os seus direitos na LGPD.",
      "Gravações de Speaking, transcrições, textos de atividades, CPF/telefone/data de nascimento informados e anotações administrativas ficam enquanto forem úteis ao acompanhamento do aluno e à administração das aulas, até você pedir a exclusão ou até a exclusão da conta, conforme a análise do pedido. Ainda não há um prazo único e definitivo de retenção para todos os tipos de dado; quando ele for definido, será publicado nesta política. Enquanto isso, você pode pedir acesso, correção ou exclusão a qualquer momento, como explicado na próxima seção, e respondemos indicando o que foi excluído e o que, se for o caso, precisa ser mantido por obrigação legal ou defesa de direitos.",
    ],
  },
  {
    title: "12. Seus direitos: acesso, exportação, correção e exclusão",
    paragraphs: [
      "Na LGPD, você pode pedir: confirmação de que tratamos seus dados; acesso a eles; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários ou tratados fora da lei; portabilidade; informação sobre com quem compartilhamos; e revogação de consentimento, quando o tratamento depender dele. Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).",
      "Parte disso você faz direto na plataforma: no seu perfil, o botão Exportar meus dados baixa um arquivo com os dados da sua conta (perfil, matrículas, progresso, atividades, transcrições e feedbacks de Speaking, medalhas, pontos e certificados). Por segurança, esse arquivo não inclui senha, links temporários de áudio nem dados de outras pessoas.",
      "Também no perfil, você pode solicitar a exclusão da conta digitando a confirmação pedida. A solicitação não apaga a conta na hora: ela é registrada e analisada pela administração, e a conta continua ativa até a exclusão ser efetivada. Antes de efetivar, podemos confirmar sua identidade e verificar se há aula, pagamento ou obrigação pendente; dados que a lei exige conservar são mantidos apenas para essa finalidade, e explicamos isso na resposta. Para os demais pedidos, use a página de contato, o WhatsApp ou o e-mail " + CONTACT_EMAIL + ".",
    ],
  },
  {
    title: "13. Segurança e transferência internacional",
    paragraphs: [
      "Aplicamos medidas como acesso restrito por papel (aluno, professor e administração), senha guardada com hash, CPF mascarado na tela, arquivos privados com links temporários e registro de eventos administrativos. Nenhum sistema é totalmente imune a incidentes: se ocorrer um incidente de segurança relevante com seus dados, você e a ANPD serão comunicados conforme a LGPD.",
      "Alguns prestadores citados nesta política podem processar dados em servidores fora do Brasil. Nesses casos, a transferência segue as salvaguardas previstas na LGPD e nos contratos e políticas desses prestadores, sempre limitada ao necessário para o serviço funcionar.",
    ],
  },
  {
    title: "14. Mudanças nesta política e contato",
    paragraphs: [
      "Esta política pode ser atualizada quando o serviço mudar de verdade: novo recurso, novo prestador ou nova regra de retenção. A versão vigente fica sempre nesta página, com a data no topo; mudança relevante para alunos ativos também é comunicada pelos canais habituais de contato.",
      "Dúvidas ou pedidos sobre seus dados: página de contato do site, WhatsApp ou e-mail " + CONTACT_EMAIL + ".",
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
            lede="Anderson Palafoz — Professor de Inglês. Última atualização: 24 de dezembro de 2026."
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
          Veja também os <Link href="/termos" className="font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link>.
        </p>
      </div>
    </div>
  );
}
