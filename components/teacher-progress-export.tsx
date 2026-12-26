"use client";

import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { escapeCsvCell } from "@/lib/csv";
import { buildProgressExportHtml, type StudentProgressExportItem } from "@/lib/teacher-progress-export-html";

export function TeacherProgressExport({ students }: { students: StudentProgressExportItem[] }) {
  const exportCSV = () => {
    const csvRows = [
      ["Nome", "E-mail", "Status de Acesso", "Cursos Matriculados"].map(escapeCsvCell).join(";"),
      ...students.map((s) => [
        s.name || "",
        s.email,
        s.approvalStatus,
        s.enrollmentsCount,
      ].map(escapeCsvCell).join(";")),
    ].join("\n");

    const blob = new Blob([csvRows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio_progresso_alunos_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Relatório de progresso exportado em CSV!");
  };

  const exportPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Permita popups para baixar o PDF.");
      return;
    }
    // HTML montado com escape de todos os campos do aluno (lib/teacher-progress-export-html.ts).
    printWindow.document.write(buildProgressExportHtml(students));
    printWindow.document.close();
    toast.success("Relatório preparado para impressão ou salvamento em PDF.");
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={exportCSV} disabled={students.length === 0} title={students.length === 0 ? "Nada para exportar ainda" : undefined} variant="outline" className="h-10 gap-2 disabled:opacity-50">
        <Download size={16} className="text-primary" /> Exportar CSV
      </Button>
      <Button onClick={exportPDF} disabled={students.length === 0} title={students.length === 0 ? "Nada para exportar ainda" : undefined} className="h-10 gap-2 bg-primary text-white hover:bg-primary/90 disabled:opacity-50">
        <FileText size={16} /> Exportar PDF
      </Button>
    </div>
  );
}
