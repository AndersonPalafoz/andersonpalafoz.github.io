"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useLocalStorageSnapshot } from "@/lib/use-local-storage-snapshot";
import { ChevronDown, Eye, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import type { EffectiveRole } from "@/lib/role-capabilities";

type PreviewRole = "admin" | "professor" | "student";

type RolePreviewState = {
  actualRole: EffectiveRole;
  previewRole: PreviewRole | null;
  visibleRole: EffectiveRole;
  enabled: boolean;
  setPreviewRole: (role: PreviewRole | null) => void;
};

const RolePreviewContext = createContext<RolePreviewState | null>(null);
const STORAGE_KEY = "ap-role-preview";

export function RolePreviewProvider({ actualRole, enabled, children }: { actualRole: EffectiveRole; enabled: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const storedRole = useLocalStorageSnapshot(STORAGE_KEY);
  const previewRole = storedRole === "admin" || storedRole === "professor" || storedRole === "student" ? storedRole : null;

  const setPreviewRole = useCallback((role: PreviewRole | null) => {
    if (!enabled) return;
    if (role) window.localStorage.setItem(STORAGE_KEY, role);
    else window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event("ap:local-storage-changed"));
    // Auditoria + trava no servidor (aluno: somente leitura e sem
    // conteúdo de admin/professor). Só navega depois de o cookie estar
    // gravado, para a página de destino já nascer com a trava — ficar
    // na tela atual vazava o conteúdo do papel anterior.
    void fetch("/api/admin/role-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    })
      .catch(() => undefined)
      .finally(() => {
        if (role === "student") router.push("/dashboard");
        else if (role === "professor") router.push("/professor");
        else if (role === "admin") router.push("/admin");
        else router.refresh();
      });
  }, [enabled, router]);

  const value = useMemo<RolePreviewState>(() => ({
    actualRole,
    previewRole: enabled ? previewRole : null,
    visibleRole: enabled && previewRole ? previewRole : actualRole,
    enabled,
    setPreviewRole,
  }), [actualRole, enabled, previewRole, setPreviewRole]);

  return <RolePreviewContext.Provider value={value}>{children}</RolePreviewContext.Provider>;
}

export function useRolePreview() {
  const value = useContext(RolePreviewContext);
  if (!value) throw new Error("useRolePreview deve ser usado dentro de RolePreviewProvider.");
  return value;
}

export function RolePreviewToolbar() {
  const { actualRole, previewRole, enabled, setPreviewRole } = useRolePreview();
  if (!enabled || actualRole !== "superadmin") return null;

  return (
    <div className="min-w-0 shrink-0 rounded-xl border border-white/15 bg-white/[0.06] p-2 text-white">
      <div className="flex min-w-0 items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-base font-bold">
          <span className="flex shrink-0 items-center gap-1.5"><Eye size={18} aria-hidden="true" className="shrink-0" /><span>Ver como</span></span>
          <select
            value={previewRole || "superadmin"}
            onChange={(event) => setPreviewRole(event.target.value === "superadmin" ? null : event.target.value as PreviewRole)}
            className="min-h-11 min-w-0 flex-1 rounded-lg bg-white px-2 text-base font-bold text-[#0B1F3A] outline-none focus:ring-2 focus:ring-brand-500"
            aria-label="Visualizar interface como outro papel"
          >
            <option value="superadmin">Superadmin</option>
            <option value="admin">Admin</option>
            <option value="professor">Professor</option>
            <option value="student">Aluno (somente leitura)</option>
          </select>
        </label>
        {previewRole && <button type="button" onClick={() => setPreviewRole(null)} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-white/25 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Voltar a Superadmin" title="Voltar a Superadmin"><RotateCcw size={18} aria-hidden="true" /></button>}
      </div>
      {previewRole && (
        <details className="group mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 text-base font-semibold leading-snug text-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [&::-webkit-details-marker]:hidden">
            <span>{previewRole === "student" ? "Aluno: somente leitura" : "Modo visual ativo"}</span>
            <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <p className="px-1 pb-1 text-base leading-snug text-white/80">{previewRole === "student" ? "Nenhuma ação é feita em nome do aluno e a entrada/saída fica registrada." : "Sua sessão e as permissões reais permanecem inalteradas."}</p>
        </details>
      )}
    </div>
  );
}
