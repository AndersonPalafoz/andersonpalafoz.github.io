"use client";

import { useState } from "react";
import { Award, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CertificateVerificationQr } from "@/components/certificate-verification-qr";

interface CertificateModalProps {
  courseId: number;
  courseName: string;
  percentage: number;
}

export function CertificateModal({ courseId, courseName, percentage }: CertificateModalProps) {
  // Garantir uso de courseName para satisfazer o compilador
  const titleForDisplay = courseName;
  const [loading, setLoading] = useState(false);
  const [certData, setCertData] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);

  const fetchCertificate = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/certificate?courseId=${courseId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao carregar certificado");

      if (!json.eligible) {
        toast.error(`Você concluiu ${json.percentage}% do curso. O certificado é liberado automaticamente ao atingir 100%!`);
        return;
      }

      setCertData(json);
      setShowModal(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar certificado");
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div>
      <Button
        onClick={fetchCertificate}
        disabled={loading || percentage < 100}
        className={`w-full sm:w-auto font-bold text-sm gap-2 ${
          percentage >= 100
            ? "bg-success-600 hover:bg-success-700 text-white shadow-md animate-pulse"
            : "bg-muted text-muted-foreground cursor-not-allowed"
        }`}
      >
        {loading ? <Loader2 className="animate-spin" size={16} /> : <Award size={18} />}
        {percentage >= 100 ? "Baixar Certificado Oficial (PDF)" : `Certificado Bloqueado (${percentage}%)`}
      </Button>

      {showModal && certData && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center overflow-y-auto p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-8 shadow-2xl relative space-y-6 border-8 border-primary/10 print:border-none">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-2">
                <Award size={36} />
              </div>
              <span className="text-xs font-bold uppercase tracking-widest text-primary">Anderson Palafoz</span>
              <h2 className="text-3xl font-extrabold text-foreground font-serif">Certificado de Conclusão</h2>
              <p className="text-sm text-muted-foreground">Certificamos com orgulho que</p>
              <h3 className="text-2xl font-bold text-foreground border-b-2 border-primary/25 pb-2 inline-block px-6">
                {certData.studentName}
              </h3>
              <p className="text-sm text-muted-foreground pt-2">
                concluiu com êxito o programa de ensino de inglês e capacitação acadêmica correspondente ao curso:
              </p>
              <h4 className="text-xl font-bold text-primary">{titleForDisplay}</h4>
              {/* PUB2-02: sem fallback inventado no documento oficial — o campo
                  só aparece quando o banco tem o valor. */}
              {(certData.workloadHours || certData.level) && (
                <p className="text-xs text-muted-foreground font-semibold pt-1">
                  {certData.workloadHours ? `Carga Horária: ${certData.workloadHours} horas` : null}
                  {certData.workloadHours && certData.level ? "  •  " : null}
                  {certData.level ? `Nível: ${certData.level}` : null}
                </p>
              )}
              <p className="text-xs text-muted-foreground pt-1">Ministrado pelo Prof. {certData.instructor}</p>
            </div>

            <CertificateVerificationQr code={certData.certificateCode} />

            <div className="pt-6 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
              <div>
                <p className="font-medium text-foreground">Data de Conclusão: {certData.issueDate}</p>
                <p className="font-mono mt-0.5 text-muted-foreground">Código: {certData.certificateCode}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-foreground">Anderson Palafoz</p>
                <p>Professor de Inglês · Licenciado em Letras (UFBA)</p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 print:hidden">
              <Button onClick={handlePrint} className="bg-primary hover:bg-primary/90 text-white font-bold text-xs gap-2">
                <Download size={16} /> Imprimir / Salvar PDF
              </Button>
              <Button variant="outline" onClick={() => setShowModal(false)} className="text-xs">
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
