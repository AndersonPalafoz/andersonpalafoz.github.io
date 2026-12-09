"use client";

import { useState } from "react";
import { Award, Download, Share2, Check, X } from "lucide-react";
import { toast } from "sonner";

interface MedalCertificateModalProps {
  medalName: string;
  medalDescription: string;
  userName: string;
  awardedDate: string;
  onClose: () => void;
}

export function MedalCertificateModal({ medalName, medalDescription, userName, awardedDate, onClose }: MedalCertificateModalProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    const text = `Acabei de conquistar a medalha "${medalName}" na Plataforma Anderson Palafoz! 🚀 #Inglês #Conquista`;
    if (navigator.share) {
      navigator.share({
        title: `Conquista: ${medalName}`,
        text: text,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Texto copiado para a área de transferência!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-3xl border border-border dark:border-border bg-white dark:bg-card p-8 shadow-2xl space-y-6 relative overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-muted dark:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-white transition"
        >
          <X size={18} />
        </button>

        <div className="text-center space-y-3 pt-2">
          <div className="mx-auto h-20 w-20 rounded-3xl bg-primary/10 dark:bg-brand-950/60 text-primary flex items-center justify-center shadow-inner">
            <Award size={40} />
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary/5 dark:bg-primary/15 text-primary border border-primary/25 dark:border-primary/30">
            Certificado de Conquista Oficial
          </span>
          <h3 className="text-2xl font-black text-foreground dark:text-foreground">{medalName}</h3>
          <p className="text-xs text-muted-foreground dark:text-muted-foreground max-w-sm mx-auto">{medalDescription}</p>
        </div>

        {/* Prévia do Certificado */}
        <div className="rounded-2xl border-2 border-dashed border-primary/25 dark:border-primary/30 bg-primary/5 dark:bg-brand-950/10 p-6 text-center space-y-2">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground font-bold">Certificamos que</p>
          <h4 className="text-xl font-black text-foreground dark:text-foreground">{userName}</h4>
          <p className="text-xs text-muted-foreground dark:text-muted-foreground">
            completou com excelência os requisitos acadêmicos e conquistou o emblema oficial em <strong className="text-primary">{awardedDate}</strong>.
          </p>
          <div className="pt-3 flex items-center justify-center gap-6 text-[10px] text-muted-foreground font-semibold">
            <span>Anderson Palafoz Platform</span>
            <span>•</span>
            <span>Validação Verificada</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-xl border border-border dark:border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground dark:text-muted-foreground hover:bg-muted transition"
          >
            {copied ? <Check size={16} className="text-success-600" /> : <Share2 size={16} />}
            Compartilhar
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-black text-white shadow-md shadow-primary/20 transition hover:bg-primary/90"
          >
            <Download size={16} /> Baixar / Imprimir Certificado
          </button>
        </div>
      </div>
    </div>
  );
}
