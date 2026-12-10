"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  GraduationCap,
  ShieldCheck,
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
  signedPdfUrl: string | null;
  hasSignedPdf: boolean;
  includeSiteBranding: boolean;
  certificateTemplateId: number | null;

  signatureType: "none" | "manual" | "govbr" | null;
  course: {
    title: string;
  } | null;
}

export function ProfileLearningHistoryAndCertificates() {
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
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
        }

        const certsData =
          certRes && certRes.ok ? await certRes.json() : { certificates: [] };
        setCertificates(certsData.certificates || []);
      } catch (error) {
        console.error("Erro ao carregar histórico no perfil:", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, []);

  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-border bg-white space-y-4 animate-pulse">
        <div className="h-6 w-56 bg-muted rounded"></div>
        <div className="h-24 bg-muted rounded-xl"></div>
        <div className="h-24 bg-muted rounded-xl"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Seção Histórico de Aprendizado */}
      <div className="p-6 rounded-xl border border-border bg-white space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/5 text-primary flex items-center justify-center font-bold">
              <GraduationCap size={22} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-base">
                Histórico de Aprendizado
              </h3>
              <p className="text-xs text-muted-foreground">
                Cursos matriculados, andamento e progresso geral
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/meus-cursos"
            className="text-xs font-bold text-primary hover:text-primary flex items-center gap-1"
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
                    <h4 className="font-bold text-foreground text-sm">
                      {enrol.course?.title}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Nível:{" "}
                      <span className="font-semibold text-foreground">
                        {enrol.course?.level || "Geral"}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                      enrol.progress >= 100
                        ? "bg-success-50 text-success-700"
                        : "bg-brand-50 text-brand-700"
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
                <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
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
            <p className="text-sm text-muted-foreground">
              Você ainda não se matriculou em nenhum curso.
            </p>
            <Link
              href="/cursos"
              className="mt-3 inline-block bg-primary text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-primary/90 transition"
            >
              Explorar Cursos
            </Link>
          </div>
        )}
      </div>

      {/* Seção Certificados Conquistados */}
      <div className="p-6 rounded-xl border border-border bg-white space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/5 text-primary flex items-center justify-center font-bold">
              <Award size={22} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-base">
                Certificados e Conquistas
              </h3>
              <p className="text-xs text-muted-foreground">
                Baixe certificados assinados (manual ou gov.br) ao concluir 100%
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/certificados"
            className="text-xs font-bold text-primary hover:text-primary flex items-center gap-1"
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
                    <h4 className="font-bold text-foreground text-sm">
                      {cert.course?.title || "Curso"}
                    </h4>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {cert.includeSiteBranding
                        ? "Logo da plataforma"
                        : "Modelo institucional"}
                    </span>
                    {cert.hasSignedPdf && (
                      <span className="inline-flex items-center gap-1 bg-success-50 text-success-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        <ShieldCheck size={12} />{" "}
                        {cert.signatureType === "govbr"
                          ? "Assinado gov.br"
                          : "Assinado"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Concluído em{" "}
                    {new Date(cert.issuedAt).toLocaleDateString("pt-BR")}
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[220px]">
                  {cert.hasSignedPdf ? (
                    <a
                      href={
                        cert.signedPdfUrl ||
                        `/api/certificates/${cert.id}/download`
                      }
                      download
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      <Download size={14} /> Baixar PDF Assinado
                    </a>
                  ) : cert.certificateUrl ? (
                    <a
                      href={cert.certificateUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      <Download size={14} /> Baixar PDF
                    </a>
                  ) : (
                    <span className="text-center text-xs italic text-muted-foreground">
                      Disponível em breve
                    </span>
                  )}
                  {/* Compartilhar aponta para a página pública de
                      verificação: o PDF em si exige login (rota de download)
                      e não serve como link público. */}
                  <CertificateShareButton
                    certificateUrl={cert.certificateCode ? `/verificar/${encodeURIComponent(cert.certificateCode)}` : null}
                    courseTitle={cert.course?.title || "Curso"}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 bg-muted/60 rounded-xl border border-dashed border-border">
            <Award className="mx-auto text-muted-foreground mb-2" size={32} />
            <p className="text-sm text-muted-foreground">
              Nenhum certificado emitido ainda. Conclua os módulos para
              conquistar o seu!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
