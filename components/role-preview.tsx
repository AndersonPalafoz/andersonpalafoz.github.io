"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocalStorageSnapshot } from "@/lib/use-local-storage-snapshot";
import { ChevronDown, Eye, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import type { EffectiveRole } from "@/lib/role-capabilities";
import {
  formatPreviewElapsed,
  isPreviewRole,
  ROLE_PREVIEW_REFRESH_MS,
  ROLE_PREVIEW_STARTED_AT_KEY,
  ROLE_PREVIEW_STORAGE_KEY,
  type PreviewRole,
} from "@/lib/role-preview-shared";

type RolePreviewState = {
  actualRole: EffectiveRole;
  previewRole: PreviewRole | null;
  visibleRole: EffectiveRole;
  enabled: boolean;
  changing: boolean;
  error: string | null;
  startedAt: number | null;
  setPreviewRole: (role: PreviewRole | null) => void;
};

const RolePreviewContext = createContext<RolePreviewState | null>(null);

async function postPreview(role: PreviewRole | null, refresh = false) {
  const response = await fetch("/api/admin/role-preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, refresh }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`role-preview ${response.status}`);
  return response;
}

export function RolePreviewProvider({ actualRole, enabled, children }: { actualRole: EffectiveRole; enabled: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const storedRole = useLocalStorageSnapshot(ROLE_PREVIEW_STORAGE_KEY);
  const storedStartedAt = useLocalStorageSnapshot(ROLE_PREVIEW_STARTED_AT_KEY);
  const previewRole = isPreviewRole(storedRole) ? storedRole : null;
  const startedAt = storedStartedAt && Number.isFinite(Number(storedStartedAt))
    ? Number(storedStartedAt)
    : null;
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setPreviewRole = useCallback((role: PreviewRole | null) => {
    if (!enabled || changing) return;
    setChanging(true);
    setError(null);
    // Servidor primeiro: só muda a interface depois de o cookie httpOnly
    // estar gravado. Antes o localStorage mudava na hora e a falha da
    // requisição era ignorada, deixando interface e servidor em papéis
    // diferentes — a prévia parecia "voltar sozinha" para superadmin.
    void postPreview(role)
      .then(() => {
        if (role) {
          window.localStorage.setItem(ROLE_PREVIEW_STORAGE_KEY, role);
          window.localStorage.setItem(ROLE_PREVIEW_STARTED_AT_KEY, String(Date.now()));
        } else {
          window.localStorage.removeItem(ROLE_PREVIEW_STORAGE_KEY);
          window.localStorage.removeItem(ROLE_PREVIEW_STARTED_AT_KEY);
        }
        window.dispatchEvent(new Event("ap:local-storage-changed"));
        // Só navega depois de o cookie estar gravado, para a página de
        // destino já nascer com a trava do papel escolhido.
        if (role === "student") router.push("/dashboard");
        else if (role === "professor") router.push("/professor");
        else if (role === "admin") router.push("/admin");
        else router.refresh();
      })
      .catch(() => {
        setError("Não foi possível trocar o papel agora. O papel atual foi mantido; tente de novo.");
      })
      .finally(() => setChanging(false));
  }, [changing, enabled, router]);

  // Persistência até a saída manual: renova o cookie do servidor ao
  // abrir o painel, ao voltar para a aba, ao recuperar a conexão e a
  // cada 15 minutos. Se o cookie já tiver vencido, a sincronização
  // reentra no mesmo papel (com auditoria) em vez de cair para
  // superadmin no meio do uso.
  useEffect(() => {
    if (!enabled || !previewRole) return;
    let cancelled = false;

    const sync = () => {
      // Outra aba pode ter saído da prévia: nunca ressuscitar um papel
      // que o armazenamento local já não confirma.
      if (window.localStorage.getItem(ROLE_PREVIEW_STORAGE_KEY) !== previewRole) return;
      if (!window.localStorage.getItem(ROLE_PREVIEW_STARTED_AT_KEY)) {
        window.localStorage.setItem(ROLE_PREVIEW_STARTED_AT_KEY, String(Date.now()));
        window.dispatchEvent(new Event("ap:local-storage-changed"));
      }
      void postPreview(previewRole, true)
        .then(() => { if (!cancelled) setError(null); })
        .catch(() => {
          if (!cancelled) {
            setError("A sincronização do modo \"Ver como\" falhou. Ele continua ativo nesta tela e será tentado de novo automaticamente.");
          }
        });
    };

    sync();
    const interval = window.setInterval(sync, ROLE_PREVIEW_REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") sync(); };
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, previewRole]);

  const value = useMemo<RolePreviewState>(() => ({
    actualRole,
    previewRole: enabled ? previewRole : null,
    visibleRole: enabled && previewRole ? previewRole : actualRole,
    enabled,
    changing,
    error,
    startedAt: enabled && previewRole ? startedAt : null,
    setPreviewRole,
  }), [actualRole, changing, enabled, error, previewRole, setPreviewRole, startedAt]);

  return <RolePreviewContext.Provider value={value}>{children}</RolePreviewContext.Provider>;
}

export function useRolePreview() {
  const value = useContext(RolePreviewContext);
  if (!value) throw new Error("useRolePreview deve ser usado dentro de RolePreviewProvider.");
  return value;
}

const PREVIEW_LABEL: Record<PreviewRole, string> = {
  admin: "Admin",
  professor: "Professor",
  student: "Aluno",
};

export function RolePreviewToolbar() {
  const { actualRole, previewRole, enabled, changing, error, startedAt, setPreviewRole } = useRolePreview();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!previewRole) return;
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, [previewRole]);
  if (!enabled || actualRole !== "superadmin") return null;

  return (
    <div className="min-w-0 shrink-0 rounded-xl border border-white/15 bg-white/[0.06] p-2 text-white">
      <div className="flex min-w-0 items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-base font-bold">
          <span className="flex shrink-0 items-center gap-1.5"><Eye size={18} aria-hidden="true" className="shrink-0" /><span>Ver como</span></span>
          <select
            value={previewRole || "superadmin"}
            disabled={changing}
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
            <span role="status">Vendo como {PREVIEW_LABEL[previewRole]} {formatPreviewElapsed(startedAt, now)} — até sair manualmente</span>
            <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <p className="px-1 pb-1 text-base leading-snug text-white/80">Este modo fica ativo até você voltar manualmente para Superadmin; ele é renovado automaticamente enquanto sua sessão estiver ativa. {previewRole === "student" ? "Aluno: somente leitura — nenhuma ação é feita em nome do aluno e a entrada/saída fica registrada." : "Sua sessão e as permissões reais permanecem inalteradas."}</p>
        </details>
      )}
      {error && <p className="mt-1 px-1 text-base leading-snug text-amber-200" role="alert">{error}</p>}
    </div>
  );
}
