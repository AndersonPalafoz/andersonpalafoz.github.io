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
    <div className="p-6 rounded-xl border border-border bg-white space-y-4">
      <div className="flex items-center gap-2">
        <Clock className="text-primary" size={20} />
        <h3 className="font-bold text-foreground text-sm">Segurança & Inatividade</h3>
      </div>
      <p className="text-xs text-muted-foreground">
        Defina o tempo limite de ociosidade necessário para que sua sessão seja encerrada automaticamente.
      </p>

      <div className="flex items-center gap-3 pt-2">
        {[10, 20, 30, 45, 60].map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleChangeMinutes(opt)}
            className={`px-4 py-2 rounded-full text-xs font-black transition ${minutes === opt ? "bg-primary text-white shadow-sm" : "bg-muted text-foreground hover:bg-muted"}`}
          >
            {opt} min
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2 text-[11px] text-success-600 font-bold">
        <ShieldCheck size={14} /> <span>Sua preferência foi salva com segurança neste navegador.</span>
      </div>
    </div>
  );
}
