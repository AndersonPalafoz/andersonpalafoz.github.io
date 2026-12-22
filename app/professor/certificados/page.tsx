import Link from "next/link";
import { ArrowLeft, Award, GraduationCap } from "lucide-react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { CertificateIssuedList } from "@/components/certificate-issued-list";

export const metadata = {
  title: "Certificados | Professor",
  description: "Consulte os certificados gerados automaticamente na conclusão dos cursos sob sua gestão.",
};

export default async function ProfessorCertificatesPage() {
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    !["professor", "admin", "super_admin"].includes(session.user.role || "")
  ) {
    redirect("/login?callbackUrl=/professor/certificados");
  }

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="page-container space-y-8">
        <header className="dashboard-hero flex flex-col gap-5 rounded-3xl p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="section-kicker">
              <GraduationCap size={16} aria-hidden="true" /> Certificados
            </div>
            <h1 className="flex min-w-0 items-center gap-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              <Award aria-hidden="true" className="shrink-0 text-primary" />
              <span className="break-words">Certificados</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
              Os certificados são gerados automaticamente na conclusão do curso. Aqui você apenas
              consulta e baixa os documentos dos cursos que pode gerenciar.
            </p>
          </div>
          <Link
            href="/professor"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-background px-4 py-3 text-base font-bold text-foreground transition hover:border-primary/25 hover:bg-muted"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel
          </Link>
        </header>

        <CertificateIssuedList teacherView />
      </div>
    </main>
  );
}
