import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { StudentCertificatesGallery } from "@/components/student-certificates-gallery";
import Link from "next/link";
import { ArrowLeft, Award, ShieldCheck } from "lucide-react";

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
          <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 text-base font-bold text-muted-foreground dark:text-muted-foreground hover:text-[#8F0E15]">
            <ArrowLeft size={16} /> Voltar ao Dashboard
          </Link>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="section-kicker">
                <Award size={15} aria-hidden="true" /> Certificados
              </span>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Meus certificados</h1>
              <p className="mt-1.5 text-base text-muted-foreground dark:text-muted-foreground">Seu certificado é gerado automaticamente, em um único modelo, quando você conclui o curso. Certificado de conclusão de curso livre: não é certificação oficial de proficiência nem diploma reconhecido pelo MEC.</p>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-success-500/30 bg-success-500/10 px-4 py-3 text-base font-bold text-success-800 dark:text-success-200">
              <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-success-600" />
              <span>Documento digital verificável pelo código ou QR.</span>
            </div>
          </div>
        </div>
      </header>

      <main className="page-container mt-8 space-y-6">
        <StudentCertificatesGallery />
      </main>
    </div>
  );
}
