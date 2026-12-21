// Rótulos em português para valores crus de status/papel que chegam do banco
// ou de integrações (ALP2-11). Valores desconhecidos passam como estão, para
// não esconder informação; só os conhecidos ganham tradução e cor de selo.

export type StatusMeta = { label: string; className: string };

const STUDENT_STATUS: Record<string, StatusMeta> = {
  active: { label: "Ativo", className: "bg-success-100 text-success-700 dark:bg-success-950/40 dark:text-success-300" },
  inactive: { label: "Inativo", className: "bg-muted text-muted-foreground dark:text-muted-foreground" },
  pending: { label: "Pendente", className: "bg-warn-100 text-warn-800 dark:bg-warn-950/40 dark:text-warn-300" },
  suspended: { label: "Suspenso", className: "bg-primary/10 text-primary dark:bg-primary/15 dark:text-brand-300" },
  legacy: { label: "Cadastro antigo", className: "bg-muted text-muted-foreground dark:text-muted-foreground" },
};

export function studentStatusMeta(status?: string | null): StatusMeta {
  if (!status) return { label: "Sem status", className: "bg-muted text-muted-foreground dark:text-muted-foreground" };
  return STUDENT_STATUS[status] ?? { label: status, className: "bg-muted text-muted-foreground dark:text-muted-foreground" };
}

const ROLE_LABELS: Record<string, string> = {
  user: "Aluno",
  student: "Aluno",
  admin: "Administrador",
  superadmin: "Superadmin",
  super_admin: "Superadmin",
  professor: "Professor",
  teacher: "Professor",
};

export function roleLabel(role?: string | null): string {
  if (!role) return "Aluno";
  return ROLE_LABELS[role] ?? role;
}

const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
  scheduled: "Agendada",
};

export function submissionStatusLabel(status?: string | null): string {
  if (!status) return "Pendente";
  return SUBMISSION_STATUS_LABELS[status] ?? status;
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: "Aprovado",
  unpaid: "Não pago",
  past_due: "Vencido",
  refunded: "Reembolsado",
  canceled: "Cancelado",
  cancelled: "Cancelado",
  incomplete: "Incompleto",
  unverified: "Pagamento não verificado",
};

export function paymentStatusLabel(status?: string | null): string {
  if (!status) return "Pagamento não verificado";
  return PAYMENT_STATUS_LABELS[status] ?? status;
}

const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  active: "Ativa",
  trialing: "Em teste",
  past_due: "Vencida",
  unpaid: "Não paga",
  canceled: "Cancelada",
  cancelled: "Cancelada",
  incomplete: "Incompleta",
  paused: "Pausada",
};

export function subscriptionStatusLabel(status?: string | null): string {
  if (!status) return "Sem status";
  return SUBSCRIPTION_STATUS_LABELS[status] ?? status;
}
