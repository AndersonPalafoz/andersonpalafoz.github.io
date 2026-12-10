import { db } from "@/lib/db";
import { certificates, courses, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { Award, CheckCircle2, Download, ShieldCheck, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { generateCertificateQrDataUrl } from "@/lib/certificate-qr";
import { EmptyState } from "@/components/empty-state";
import {
  createSignedCertificatePdfUrl,
  createSignedCertificateUrl,
} from "@/lib/learning-storage";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<any> {
  const { code } = await params;
  const cert = await db.select({
    studentName: users.name,
    courseTitle: courses.title,
    level: certificates.level,
  })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.certificateCode, code))
    .limit(1);

  const title = cert.length > 0 ? `Certificado de Conclusão — ${cert[0].studentName} (${cert[0].courseTitle})` : "Verificação de Certificado | Anderson Palafoz";
  const description = "Certificado oficial emitido por Anderson Palafoz. Documento autenticado.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://andersonpalafoz.vercel.app/verificar/${code}`,
      images: [
        {
          url: "https://andersonpalafoz.vercel.app/og-certificate.png",
          width: 1200,
          height: 630,
          alt: "Certificado Oficial Anderson Palafoz",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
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
    signatureType: certificates.signatureType,
    signedPdfUrl: certificates.signedPdfUrl,
    certificateUrl: certificates.certificateUrl,
    studentName: users.name,
    courseTitle: courses.title,
  })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.certificateCode, code))
    .limit(1);

  if (cert.length === 0) {
    return (
      <main className="site-shell flex min-h-screen items-center justify-center bg-muted/60 p-6 text-foreground dark:bg-background dark:text-foreground">
        <EmptyState
          icon={<ShieldCheck size={24} />}
          title="Certificado Não Encontrado"
          description={<>O código de autenticidade informado ({code}) não corresponde a nenhum certificado válido emitido na plataforma.</>}
          action={
            <Link href="/" className="btn-primary inline-flex min-h-11 items-center justify-center text-xs">
              Voltar ao Início
            </Link>
          }
          className="w-full max-w-md p-8 text-center"
        />
      </main>
    );
  }

  const item = cert[0];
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
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary">
            <ArrowLeft size={16} /> Anderson Palafoz
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-500/10 px-3 py-1 text-xs font-bold text-success-700 dark:text-success-300">
            <CheckCircle2 size={14} /> Documento Oficial Autêntico
          </span>
        </div>
      </header>

      <main className="page-container mt-10 max-w-2xl">
        <section className="surface-card space-y-6 p-8 sm:p-10">
          <div className="text-center space-y-2 border-b border-border dark:border-border pb-6">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Award size={32} />
            </div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">Validação de Autenticidade</p>
            <h1 className="text-2xl font-black text-foreground sm:text-3xl">{item.courseTitle}</h1>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">Nível {item.level} • Concluído em {new Date(item.issuedAt).toLocaleDateString("pt-BR")}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-sm bg-muted/30 p-5 rounded-2xl border border-border/50">
            <div>
              <p className="text-xs font-bold text-muted-foreground dark:text-muted-foreground uppercase">Titular do Certificado</p>
              <p className="mt-1 font-black text-foreground text-base">{item.studentName || "Aluno(a)"}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-muted-foreground dark:text-muted-foreground uppercase">Código de Autenticidade</p>
              <p className="mt-1 font-mono font-bold text-foreground text-xs bg-background p-2 rounded-lg border border-border">{item.certificateCode}</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-4 border-t border-border dark:border-border sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-3">
              {qrDataUrl && <img src={qrDataUrl} alt="QR Code para validar este certificado" className="h-20 w-20 rounded-lg border border-border bg-white p-1" />}
              <div>
                <p className="text-xs font-bold text-foreground">Validação pública</p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground dark:text-muted-foreground">Escaneie o QR Code ou use o código de autenticidade acima.</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <p className="text-xs text-muted-foreground dark:text-muted-foreground">Emitido digitalmente com assinatura oficial da plataforma.</p>
              {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-xs font-bold text-white transition hover:bg-primary/90 shadow-sm"
              >
                <Download size={15} /> Baixar PDF Oficial
              </a>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
