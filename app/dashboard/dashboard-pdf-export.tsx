"use client";

import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { createTablePdf, downloadPdf } from "@/lib/pdf-export";

interface DashboardPdfExportProps {
  userName: string;
  enrollmentsCount: number;
  certificatesCount: number;
  pendingActivitiesCount: number;
  coursesData: Array<{
    title: string;
    level: string;
    progress: number;
    status: string;
  }>;
}

export function DashboardPdfExport({
  userName,
  enrollmentsCount,
  certificatesCount,
  pendingActivitiesCount,
  coursesData,
}: DashboardPdfExportProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    try {
      setLoading(true);
      const rows = coursesData.map((c) => [
        c.title,
        c.level,
        c.status === "completed" ? "Concluído" : "Em andamento",
        `${c.progress}%`,
      ]);

      const summaryRows = [
        ["Aluno(a)", userName],
        ["Cursos Ativos / Inscritos", String(enrollmentsCount)],
        ["Certificados Obtidos", String(certificatesCount)],
        ["Atividades Pendentes", String(pendingActivitiesCount)],
        ["Data de Emissão", new Date().toLocaleDateString("pt-BR")],
      ];

      // Resumo + cursos no mesmo relatório: antes as linhas dos cursos
      // eram montadas e descartadas, e o PDF saía sem curso nenhum.
      const courseRows = rows.length > 0
        ? [["Curso", "Nível · situação · progresso"], ...rows.map(([title, level, status, progress]) => [title, `${level} · ${status} · ${progress}`])]
        : [["Curso", "Nenhum curso matriculado ainda"]];
      const pdfBytes = await createTablePdf(
        `Relatório de Progresso Acadêmico — ${userName}`,
        ["Indicador / Métrica", "Detalhe / Valor Atual"],
        [...summaryRows, ...courseRows]
      );

      downloadPdf(pdfBytes, `relatorio-progresso-${userName.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.pdf`);
      toast.success("Relatório de progresso exportado em PDF com sucesso!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao gerar PDF do relatório.");
    } finally {
      setLoading(false);
    }
  };

  const handleShareLinkedIn = () => {
    const certificados = certificatesCount === 1 ? "1 certificado" : `${certificatesCount} certificados`;
    const cursos = enrollmentsCount === 1 ? "1 curso ativo" : `${enrollmentsCount} cursos ativos`;
    const text = encodeURIComponent(
      `Estou evoluindo meus estudos de inglês com Anderson Palafoz! Já concluí ${certificados} e mantenho ${cursos} com acompanhamento. #EnglishLearning #AndersonPalafoz`
    );
    const url = encodeURIComponent(window.location.origin);
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${url}&summary=${text}`;
    window.open(linkedInUrl, "_blank", "width=600,height=600");
    toast.success("Abrindo janela de compartilhamento no LinkedIn!");
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExport}
        disabled={loading || enrollmentsCount === 0}
        title={enrollmentsCount === 0 ? "Nada para exportar ainda: nenhum curso matriculado" : undefined}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#0B1F3A] bg-white px-4 py-2.5 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white disabled:opacity-50 dark:bg-transparent dark:text-white dark:hover:bg-white dark:hover:text-[#0B1F3A]"
      >
        {loading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        Exportar Relatório PDF
      </button>

      <button
        type="button"
        onClick={handleShareLinkedIn}
        disabled={certificatesCount === 0}
        title={certificatesCount === 0 ? "Conclua um curso para compartilhar seu certificado" : undefined}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-transparent px-4 py-2.5 text-base font-bold text-muted-foreground transition hover:border-[#0A66C2] hover:text-[#0A66C2] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Share2 size={15} /> Compartilhar no LinkedIn
      </button>
    </div>
  );
}
