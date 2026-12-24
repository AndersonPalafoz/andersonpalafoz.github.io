'use client';

import { useLocalStorageSnapshot } from "@/lib/use-local-storage-snapshot";
import { Clock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export function ProfileInactivitySettings() {
  const savedMinutes = useLocalStorageSnapshot("ap_inactivity_minutes");
  const parsedMinutes = savedMinutes ? Number.parseInt(savedMinutes, 10) : 20;
  const minutes = [10, 20, 30, 45, 60].includes(parsedMinutes) ? parsedMinutes : 20;

  const handleChangeMinutes = (val: number) => {
    localStorage.setItem("ap_inactivity_minutes", String(val));
    window.dispatchEvent(new CustomEvent("ap:inactivity-changed"));
    toast.success(`Tempo limite de inatividade alterado para ${val} minutos.`);
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-2">
        <Clock className="text-primary" size={20} />
        <h3 className="font-bold text-foreground text-base">Segurança & Inatividade</h3>
      </div>
      <p className="text-base text-muted-foreground">
        Defina o tempo limite de ociosidade necessário para que sua sessão seja encerrada automaticamente.
      </p>

      <div className="flex flex-wrap items-center gap-2 pt-2" role="group" aria-label="Tempo limite de inatividade">
        {[10, 20, 30, 45, 60].map((opt) => (
          <button
            key={opt}
            type="button"
            aria-pressed={minutes === opt}
            onClick={() => handleChangeMinutes(opt)}
            className={`min-h-11 rounded-full px-4 py-2 text-base font-black transition ${minutes === opt ? "bg-primary text-white shadow-sm" : "bg-muted text-foreground hover:bg-muted/80"}`}
          >
            {opt} min
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2 text-base font-bold text-success-700 dark:text-success-300">
        <ShieldCheck size={14} aria-hidden="true" /> <span>Sua preferência foi salva com segurança neste navegador.</span>
      </div>
    </div>
  );
}
