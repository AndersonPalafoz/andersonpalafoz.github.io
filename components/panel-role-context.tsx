import { getEffectiveRole, roleLabel, type StoredRole } from "@/lib/role-capabilities";

type PanelRoleContextProps = {
  panel: "admin" | "professor";
  email?: string | null;
  role?: StoredRole;
};

const styles = {
  superadmin: "border-brand-100 bg-brand-50 text-stone-800 dark:border-stone-800/60 dark:bg-stone-900/30 dark:text-brand-50",
  admin: "border-primary/25 bg-primary/5 text-brand-900 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-100",
  professor: "border-brand-100 bg-brand-50 text-stone-800 dark:border-stone-800/60 dark:bg-stone-900/30 dark:text-brand-50",
  student: "border-border bg-muted/60 text-foreground dark:border-border dark:bg-card dark:text-foreground",
} as const;

export function PanelRoleContext({ panel, email, role }: PanelRoleContextProps) {
  const effectiveRole = getEffectiveRole({ email, role });
  const panelLabel = panel === "admin" ? "Painel de administração" : "Espaço de trabalho docente";
  const description = effectiveRole === "superadmin"
    ? "Acesso global, incluindo CMS, operações financeiras e auditoria." 
    : effectiveRole === "admin"
      ? "Gestão completa de pessoas, conteúdo, certificados e moderação."
      : "Você visualiza e gerencia somente cursos, alunos e turmas vinculados ao seu escopo.";

  return (
    <div className="site-shell border-b border-border/70 bg-background/90 backdrop-blur">
      <div className="page-container flex min-h-11 flex-wrap items-center justify-between gap-2 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span className="font-black uppercase tracking-[0.14em] text-muted-foreground">{panelLabel}</span>
          <span className="hidden h-4 w-px bg-border sm:block" />
          <span className="hidden truncate text-muted-foreground sm:block">{description}</span>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.1em] ${styles[effectiveRole]}`}>
          {roleLabel(effectiveRole)}
        </span>
      </div>
    </div>
  );
}
