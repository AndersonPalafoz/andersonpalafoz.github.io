"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  GraduationCap,
  Clock,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { CertificateShareButton } from "@/components/certificate-share-button";

interface EnrollmentItem {
  id: number;
  progress: number;
  status: string;
  enrolledAt: string | null;
  course: {
    id: number;
    title: string;
    level: string;
    estimatedHours?: number;
  };
}

interface CertificateItem {
  id: number;
  issuedAt: string;
  level: string;
  certificateCode: string | null;
  certificateUrl: string | null;
  downloadUrl: string | null;
  course: {
    title: string;
  } | null;
}

export function ProfileLearningHistoryAndCertificates() {
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const [enrollRes, certRes] = await Promise.all([
          fetch("/api/user/historico", { cache: "no-store" }),
          fetch("/api/user/certificates", { cache: "no-store" }).catch(
            () => null
          ),
        ]);

        if (enrollRes.ok) {
          const data = await enrollRes.json();
          setEnrollments(data.enrollments || []);
        } else {
          setLoadError(true);
        }

        const certsData =
          certRes && certRes.ok ? await certRes.json() : { certificates: [] };
        setCertificates(certsData.certificates || []);
      } catch (error) {
        console.error("Erro ao carregar histórico no perfil:", error);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [reloadCount]);

  if (loading) {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className="space-y-4 rounded-xl border border-border bg-card p-6 animate-pulse">
        <p className="sr-only">Carregando seu histórico de aprendizado…</p>
        <div className="h-6 w-56 bg-muted rounded"></div>
        <div className="h-24 bg-muted rounded-xl"></div>
        <div className="h-24 bg-muted rounded-xl"></div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-6 text-center shadow-xs">
        <h3 className="text-base font-black text-foreground">Não foi possível consultar seu histórico</h3>
        <p className="mx-auto max-w-md text-base leading-6 text-muted-foreground">A consulta falhou; isso não quer dizer que você não tenha cursos ou certificados.</p>
        <button type="button" onClick={() => setReloadCount((count) => count + 1)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Seção Histórico de Aprendizado */}
      <div className="p-6 rounded-xl border border-border bg-card space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/5 text-primary flex items-center justify-center font-bold">
              <GraduationCap size={22} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-base">
                Histórico de Aprendizado
              </h3>
              <p className="text-base text-muted-foreground">
                Cursos matriculados, andamento e progresso geral
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/meus-cursos"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-base font-bold text-primary hover:underline dark:text-brand-300"
          >
            Ver todos <ArrowRight size={14} />
          </Link>
        </div>

        {enrollments.length > 0 ? (
          <div className="space-y-3">
            {enrollments.map(enrol => (
              <div
                key={enrol.id}
                className="p-4 rounded-lg border border-border bg-muted/50 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="break-words font-bold text-foreground text-base">
                      {enrol.course?.title}
                    </h4>
                    <p className="text-base text-muted-foreground">
                      Nível:{" "}
                      <span className="font-semibold text-foreground">
                        {enrol.course?.level || "Geral"}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-base font-bold ${
                      enrol.progress >= 100
                        ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300"
                        : "bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-200"
                    }`}
                  >
                    {enrol.progress >= 100 ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <Clock size={13} />
                    )}
                    {enrol.progress}% Concluído
                  </span>
                </div>
                <div role="progressbar" aria-label={`Progresso de ${enrol.course?.title || "curso"}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.max(0, enrol.progress))} className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="bg-primary h-full transition-all duration-300"
                    style={{ width: `${Math.min(100, enrol.progress)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 bg-muted/60 rounded-xl border border-dashed border-border">
            <BookOpen className="mx-auto text-muted-foreground mb-2" size={32} />
            <p className="text-base text-muted-foreground">
              Você ainda não se matriculou em nenhum curso.
            </p>
            <Link
              href="/cursos"
              className="mt-3 inline-flex min-h-11 items-center bg-primary text-white text-base font-bold px-4 py-2 rounded-full hover:bg-primary/90 transition"
            >
              Explorar Cursos
            </Link>
          </div>
        )}
      </div>

      {/* Seção Certificados Conquistados */}
      <div className="p-6 rounded-xl border border-border bg-card space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/5 text-primary flex items-center justify-center font-bold">
              <Award size={22} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-base">
                Certificados e Conquistas
              </h3>
              <p className="text-base text-muted-foreground">
                Seu certificado é gerado automaticamente ao concluir o curso
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/certificados"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-base font-bold text-primary hover:underline dark:text-brand-300"
          >
            Galeria completa <ArrowRight size={14} />
          </Link>
        </div>

        {certificates.length > 0 ? (
          <div className="space-y-3">
            {certificates.map(cert => (
              <div
                key={cert.id}
                className="p-4 rounded-lg border border-border bg-muted/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="break-words font-bold text-foreground text-base">
                      {cert.course?.title || "Curso não registrado"}
                    </h4>
                  </div>
                  <p className="text-base text-muted-foreground">
                    Concluído em{" "}
                    {new Date(cert.issuedAt).toLocaleDateString("pt-BR")}
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[220px]">
                  {cert.downloadUrl || cert.certificateUrl ? (
                    <a
                      href={cert.downloadUrl || cert.certificateUrl || undefined}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      <Download size={16} /> Baixar PDF
                    </a>
                  ) : (
                    <span className="text-center text-base italic text-muted-foreground">
                      PDF não encontrado neste registro
                    </span>
                  )}
                  {/* Compartilhar aponta para a página pública de
                      verificação: o PDF em si exige login (rota de download)
                      e não serve como link público. */}
                  <CertificateShareButton
                    certificateUrl={cert.certificateCode ? `/verificar/${encodeURIComponent(cert.certificateCode)}` : null}
                    courseTitle={cert.course?.title || "Curso não registrado"}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 bg-muted/60 rounded-xl border border-dashed border-border">
            <Award className="mx-auto text-muted-foreground mb-2" size={32} />
            <p className="text-base text-muted-foreground">
              Nenhum certificado emitido ainda. Conclua os módulos para
              conquistar o seu!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
