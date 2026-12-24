import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Política de Privacidade | Anderson Palafoz",
  description: "Política de privacidade, cookies e proteção de dados da plataforma Anderson Palafoz.",
  alternates: {
    canonical: "/politica-privacidade",
  },
};

export default function PoliticaPrivacidadePage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:text-primary transition mb-6"
          >
            <ArrowLeft size={16} /> Voltar para a página inicial
          </Link>
          <PageHeader
            kicker="Transparência e Segurança"
            title="Política de Privacidade"
            lede="Última atualização: 18 de dezembro de 2026"
          />
        </div>

        <div className="surface-card p-6 sm:p-10"><div className="prose prose-lg max-w-none space-y-6 text-muted-foreground dark:prose-invert dark:text-muted-foreground">
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">1. Introdução</h2>
            <p>
              A plataforma <strong>Anderson Palafoz</strong> preza pela privacidade e proteção dos dados pessoais de seus alunos, visitantes e professores. Esta Política de Privacidade descreve como coletamos, utilizamos, armazenamos e protegemos suas informações ao utilizar nosso site e serviços educacionais.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">2. Informações Coletadas</h2>
            <p>
              Coletamos apenas as informações estritamente necessárias para a prestação dos serviços educacionais e gerenciamento acadêmico:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Dados de Identificação:</strong> Nome completo e endereço de e-mail obtidos durante a autenticação (Google OAuth) ou cadastro.</li>
              <li><strong>Dados Acadêmicos:</strong> Matrículas, progresso em cursos, frequência em aulas, atividades e submissões de materiais.</li>
              <li><strong>Comunicações:</strong> Mensagens enviadas através do formulário de contato ou sistema de mensagens diretas.</li>
              <li><strong>Métricas de navegação:</strong> visualizações de páginas públicas e cliques nos CTAs de WhatsApp e cursos, mensurados de forma agregada pelo Vercel Web Analytics. Esses eventos não incluem conteúdo de formulários, mensagens ou identificadores de conta.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">3. Uso das Informações</h2>
            <p>
              Os dados coletados são utilizados exclusivamente para:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Permitir o acesso seguro às áreas restritas (Dashboard do Aluno e Painel do Professor).</li>
              <li>Acompanhar o progresso pedagógico e emitir certificados de conclusão.</li>
              <li>Enviar notificações importantes sobre prazos (deadlines), atualizações de cursos e mensagens diretas.</li>
              <li>Garantir a segurança da plataforma e prevenir acessos não autorizados.</li>
              <li>Compreender o uso das páginas públicas e avaliar a efetividade dos CTAs, sem rastrear as áreas privadas de alunos, professores ou administração.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">4. Compartilhamento e Proteção de Dados</h2>
            <p>
              Seus dados pessoais nunca são comercializados ou cedidos a terceiros para fins publicitários. O armazenamento é realizado em servidores seguros protegidos por criptografia e protocolos de acesso restrito.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">5. Cookies e tecnologias semelhantes</h2>
            <p>
              Usamos cookies essenciais para manter sessões, preferências de tema e o funcionamento seguro da plataforma. Eles não são usados para publicidade e ajudam a proteger as áreas restritas do aluno, professor e administração. O Vercel Web Analytics, usado para as métricas agregadas descritas acima, não usa cookies; o aviso exibido no site registra apenas a escolha de consentimento no navegador.
            </p>
            <p>
              Você pode apagar os cookies nas configurações do navegador. Isso pode encerrar sua sessão ou restaurar preferências padrão.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">6. Gravações de áudio (Speaking)</h2>
            <p>
              Quando você grava um áudio de Speaking na aula e toca em enviar, a gravação é guardada em
              armazenamento privado e só pode ser ouvida por você, pelo professor responsável e pela
              administração autorizada da plataforma, por meio de links temporários que expiram. Antes de
              enviar, você pode ouvir a prévia, regravar ou descartar; a página de treino livre do painel
              não envia nem salva gravação alguma. O microfone só é acessado quando você toca em gravar.
            </p>
            <p>
              As gravações enviadas são mantidas enquanto forem necessárias ao acompanhamento pedagógico
              e à sua conta. Um prazo definitivo de retenção ainda será definido e comunicado nesta
              política; enquanto isso, você pode excluir suas gravações a qualquer momento no histórico
              da aula ou pedir a exclusão pelos canais de contato abaixo.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-foreground dark:text-foreground">7. Seus direitos e contato</h2>
            <p>
              Você pode pedir acesso, correção ou exclusão dos seus dados, e tirar dúvidas sobre esta política, pela <Link href="/contato" className="text-primary font-semibold hover:underline">página de contato</Link> ou pelo e-mail palafozanderson@gmail.com. Serviços usados para operar o site podem tratar dados na medida necessária: hospedagem e métricas agregadas (Vercel), pagamentos de materiais (Stripe), banco de dados e armazenamento de arquivos da área do aluno.
            </p>
          </section>
        </div>
        </div>

        <div className="border-t border-border pt-8 dark:border-border">
          <Link href="/contato" className="inline-flex min-h-11 items-center text-base font-bold text-primary transition hover:text-primary hover:underline">Dúvidas sobre seus dados? Fale conosco.</Link>
        </div>
      </div>
    </div>
  );
}
