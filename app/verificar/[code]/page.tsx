import { db } from "@/lib/db";
import { certificates, courses, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { Award, CheckCircle2, Download, ShieldAlert, ShieldCheck, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { generateCertificateQrDataUrl } from "@/lib/certificate-qr";
import { EmptyState } from "@/components/empty-state";
import {
  createSignedCertificatePdfUrl,
  createSignedCertificateUrl,
} from "@/lib/learning-storage";
import { getCertificateRevocation } from "@/lib/certificate-revocation";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<any> {
  const { code } = await params;
  const cert = await db.select({
    id: certificates.id,
    studentName: users.name,
    recipientName: certificates.recipientName,
    courseTitle: courses.title,
    level: certificates.level,
  })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.certificateCode, code))
    .limit(1);

  const revocation = cert.length > 0 ? await getCertificateRevocation(cert[0].id) : null;
  const title = revocation
    ? "Certificado revogado | Anderson Palafoz"
    : cert.length > 0 ? `Certificado de Conclusão — ${cert[0].recipientName?.trim() || cert[0].studentName?.trim() || "Nome não registrado"} (${cert[0].courseTitle?.trim() || "Curso não registrado"})` : "Verificação de Certificado | Anderson Palafoz";
  const description = "Certificado de conclusão verificável pelo código de autenticidade.";

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://andersonpalafoz.vercel.app/verificar/${encodeURIComponent(code)}`,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function PublicVerifyCertificatePage({ params }: Props) {
  const { code } = await params;
  const cert = await db.select({
    id: certificates.id,
    level: certificates.level,
    issuedAt: certificates.issuedAt,
    certificateCode: certificates.certificateCode,
    signedPdfUrl: certificates.signedPdfUrl,
    certificateUrl: certificates.certificateUrl,
    studentName: users.name,
    recipientName: certificates.recipientName,
    courseTitle: courses.title,
  })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.certificateCode, code))
    .limit(1);

  if (cert.length === 0) {
    return (
      <div className="site-shell flex min-h-screen items-center justify-center bg-muted/60 p-6 text-foreground dark:bg-background dark:text-foreground">
        <EmptyState
          icon={<ShieldCheck size={24} />}
          title="Certificado Não Encontrado"
          description={<>O código de autenticidade informado ({code}) não corresponde a nenhum certificado válido emitido na plataforma.</>}
          action={
            <Link href="/" className="btn-primary inline-flex min-h-11 items-center justify-center text-base">
              Voltar ao Início
            </Link>
          }
          className="w-full max-w-md p-8 text-center"
        />
      </div>
    );
  }

  const item = cert[0];
  // Certificado revogado não é válido: a página do QR precisa dizer isso
  // e não oferecer download (a API de verificação já fazia; a página, não).
  const revocation = await getCertificateRevocation(item.id);
  if (revocation) {
    return (
      <div className="site-shell flex min-h-screen items-center justify-center bg-muted/60 p-6 text-foreground dark:bg-background dark:text-foreground">
        <EmptyState
          icon={<ShieldAlert size={24} />}
          title="Certificado Revogado"
          description={<>Este certificado foi revogado em {new Date(revocation.revokedAt).toLocaleDateString("pt-BR")} e não é mais válido. Titular: {item.recipientName?.trim() || item.studentName?.trim() || "Nome não registrado"} • Curso: {item.courseTitle?.trim() || "Curso não registrado"} • Código: {item.certificateCode}</>}
          action={
            <Link href="/" className="btn-primary inline-flex min-h-11 items-center justify-center text-base">
              Voltar ao Início
            </Link>
          }
          className="w-full max-w-md p-8 text-center"
        />
      </div>
    );
  }
  // Página pública de verificação: o código é a credencial. O PDF está em
  // bucket privado, então gera URL assinada de curta duração (5 min) no
  // servidor em vez de expor o caminho/URL persistido. Sem PDF, null.
  let downloadUrl: string | null = null;
  const storedPdfUrl = item.signedPdfUrl || item.certificateUrl;
  if (storedPdfUrl) {
    try {
      downloadUrl = item.signedPdfUrl
        ? await createSignedCertificateUrl(item.signedPdfUrl)
        : await createSignedCertificatePdfUrl(item.certificateUrl!);
    } catch (error) {
      console.error("Erro ao gerar link assinado do certificado:", error);
    }
  }
  const qrDataUrl = item.certificateCode
    ? await generateCertificateQrDataUrl(item.certificateCode, { width: 180, margin: 1 })
    : null;

  return (
    <div className="site-shell min-h-screen bg-muted/60 pb-16 text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border bg-white dark:border-border dark:bg-card">
        <div className="page-container py-6 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-base font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary">
            <ArrowLeft size={16} /> Anderson Palafoz
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-500/10 px-3 py-1 text-base font-bold text-success-700 dark:text-success-300">
            <CheckCircle2 size={14} /> Certificado verificável
          </span>
        </div>
      </header>

      <div className="page-container mt-10 max-w-2xl">
        <section className="surface-card space-y-6 p-8 sm:p-10">
          <div className="text-center space-y-2 border-b border-border dark:border-border pb-6">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Award size={32} />
            </div>
            <p className="text-base font-black uppercase tracking-[0.2em] text-primary">Validação de Autenticidade</p>
            <h1 className="text-2xl font-black text-foreground sm:text-3xl">{item.courseTitle}</h1>
            <p className="text-base text-muted-foreground dark:text-muted-foreground">Nível {item.level} • Concluído em {new Date(item.issuedAt).toLocaleDateString("pt-BR")}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-base bg-muted/30 p-5 rounded-2xl border border-border/50">
            <div>
              <p className="text-base font-bold text-muted-foreground dark:text-muted-foreground uppercase">Titular do Certificado</p>
              <p className="mt-1 font-black text-foreground text-base">{item.recipientName?.trim() || item.studentName?.trim() || "Nome não registrado"}</p>
            </div>
            <div>
              <p className="text-base font-bold text-muted-foreground dark:text-muted-foreground uppercase">Código de Autenticidade</p>
              <p className="mt-1 font-mono font-bold text-foreground text-base bg-background p-2 rounded-lg border border-border">{item.certificateCode}</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-4 border-t border-border dark:border-border sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- QR gerado como data URL no cliente */}
              {qrDataUrl && <img src={qrDataUrl} alt="QR Code para validar este certificado" className="h-20 w-20 rounded-lg border border-border bg-white p-1" />}
              <div>
                <p className="text-base font-bold text-foreground">Validação pública</p>
                <p className="mt-1 max-w-xs text-base text-muted-foreground dark:text-muted-foreground">Escaneie o QR Code ou use o código de autenticidade acima.</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <p className="text-base text-muted-foreground dark:text-muted-foreground">Documento digital verificável pelo código de autenticidade. Certificado de conclusão de curso livre: não é certificação oficial de proficiência nem diploma reconhecido pelo MEC.</p>
              {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-base font-bold text-white transition hover:bg-primary/90 shadow-sm"
              >
                <Download size={15} /> Baixar PDF do certificado
              </a>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
