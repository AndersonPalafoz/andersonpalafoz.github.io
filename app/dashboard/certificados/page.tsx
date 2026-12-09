import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { StudentCertificatesGallery } from "@/components/student-certificates-gallery";
import { CertificateShareButton } from "@/components/certificate-share-button";
import Link from "next/link";
import { ArrowLeft, Award, Bell } from "lucide-react";

export const metadata = {
  title: "Meus Certificados | Área do Aluno",
  description: "Visualize, baixe e compartilhe seus certificados de conclusão conquistados.",
};

export default async function DashboardCertificatesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard/certificados");
  }

  return (
    <div className="site-shell min-h-screen bg-muted/60 pb-16 text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border bg-white dark:border-border dark:bg-card">
        <div className="page-container py-8">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary">
            <ArrowLeft size={16} /> Voltar ao Dashboard
          </Link>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-red-300">
                <Award size={15} aria-hidden="true" /> Conquistas Acadêmicas
              </span>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Galeria de Certificados</h1>
              <p className="mt-1.5 text-sm text-muted-foreground dark:text-muted-foreground">Seus certificados assinados ficam disponíveis aqui assim que você conclui 100% das aulas.</p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-success-500/30 bg-success-500/10 px-4 py-3 text-xs font-bold text-success-800 dark:text-success-200">
              <Bell size={16} aria-hidden="true" className="shrink-0 text-success-600" />
              <span>Notificações ativadas para novos certificados assinados.</span>
            </div>
          </div>
        </div>
      </header>

      <main className="page-container mt-8 space-y-6">
        <div className="hidden">
          <CertificateShareButton certificateUrl="/sample.pdf" courseTitle="Exemplo" />
        </div>
        <StudentCertificatesGallery />
      </main>
    </div>
  );
}
