/**
 * Painel "hoje/pendências" do professor: agrega só o que exige ação,
 * com link direto para a tela onde se resolve. Puro e testável; a
 * busca no banco fica em lib/teacher.ts (getTeacherPendencias).
 */
export interface TeacherPendencia {
  id: "solicitacoes" | "speaking" | "tarefas" | "certificados";
  label: string;
  count: number;
  href: string;
  hint: string;
}

export interface TeacherPendenciasInput {
  pendingStudentRequests: number;
  speakingAwaitingFeedback: number;
  tasksAwaitingFeedback: number;
  certificatesAwaitingIssue: number;
}

export function buildTeacherPendencias(input: TeacherPendenciasInput): TeacherPendencia[] {
  const all: TeacherPendencia[] = [
    { id: "solicitacoes", label: "Solicitações de alunos", count: input.pendingStudentRequests, href: "/professor/alunos", hint: "Aprovar ou recusar acesso" },
    { id: "speaking", label: "Speaking aguardando correção", count: input.speakingAwaitingFeedback, href: "/professor/progresso-aulas", hint: "Correção em texto ou áudio" },
    { id: "tarefas", label: "Tarefas aguardando correção", count: input.tasksAwaitingFeedback, href: "/professor/tarefas", hint: "Entregas sem feedback do professor" },
    { id: "certificados", label: "Certificados de conclusão", count: input.certificatesAwaitingIssue, href: "/professor/certificados", hint: "Concluintes aguardando emissão automática" },
  ];
  return all.filter((p) => p.count > 0);
}

export function totalPendencias(pendencias: TeacherPendencia[]): number {
  return pendencias.reduce((sum, p) => sum + p.count, 0);
}
