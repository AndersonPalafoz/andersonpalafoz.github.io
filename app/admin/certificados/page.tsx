import Link from "next/link";
import { ArrowLeft, Award, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { CertificateIssuedList } from "@/components/certificate-issued-list";

export const metadata = {
  title: "Certificados | Administração",
  description: "Consulte os certificados gerados automaticamente na conclusão dos cursos.",
};

export default async function AdminCertificatesPage() {
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    (session.user.role !== "admin" &&
      session.user.role !== "super_admin" &&
      session.user.role !== "professor")
  ) {
    redirect("/login?callbackUrl=/admin/certificados");
  }

  return (
    <div className="site-shell min-h-screen px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="container space-y-8 py-0">
        <header className="dashboard-hero flex flex-col gap-5 rounded-3xl p-5 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="section-kicker">
              <ShieldCheck size={16} aria-hidden="true" /> Certificados
            </div>
            <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              <Award className="text-primary" aria-hidden="true" /> Certificados
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
              Um único modelo, preenchido com os dados do aluno e do curso, gerado automaticamente
              quando o aluno conclui o curso.
            </p>
          </div>
          <Link
            href="/admin"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-background px-4 py-3 text-base font-bold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:bg-muted sm:w-fit"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel
          </Link>
        </header>

        <CertificateIssuedList />
      </div>
    </div>
  );
}
