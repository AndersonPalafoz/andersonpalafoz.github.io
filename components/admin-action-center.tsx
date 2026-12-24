"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, FileSignature, Loader2, MessageSquare, ShieldCheck, Star, Users, CalendarDays, ClipboardList, Mic2, GraduationCap } from "lucide-react";

type PendingCounts = {
  users: number;
  certificates: number;
  forum: number;
  messages: number;
  trash: number | null;
};

const initialCounts: PendingCounts = { users: 0, certificates: 0, forum: 0, messages: 0, trash: null };

type PendingFilter = "all" | "records" | "communication" | "academic";
type PendingSort = "priority" | "type";

const pendingFilters: Array<{ value: PendingFilter; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "records", label: "Cadastros" },
  { value: "communication", label: "Comunicação" },
  { value: "academic", label: "Acadêmicas" },
];

export function AdminActionCenter() {
  const [counts, setCounts] = useState<PendingCounts>(initialCounts);
  const [loading, setLoading] = useState(true);
  const [partialError, setPartialError] = useState(false);
  const [filter, setFilter] = useState<PendingFilter>("all");
  const [sort, setSort] = useState<PendingSort>("priority");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    const loadCounts = async () => {
      const requests = await Promise.allSettled([
        fetch("/api/admin/users", { cache: "no-store" }).then(response => response.ok ? response.json() : null),
        fetch("/api/admin/certificates", { cache: "no-store" }).then(response => response.ok ? response.json() : null),
        fetch("/api/admin/forum?status=pending", { cache: "no-store" }).then(response => response.ok ? response.json() : null),
        // F8: contador dedicado em vez de baixar a lista inteira de mensagens.
        fetch("/api/admin/messages/count", { cache: "no-store" }).then(response => response.ok ? response.json() : null),
        fetch("/api/admin/trash-count", { cache: "no-store" }).then(response => response.ok ? response.json() : null),
      ]);
      if (!mounted) return;
      const [usersResult, certificatesResult, forumResult, messagesResult, trashResult] = requests;
      const users = usersResult.status === "fulfilled" && Array.isArray(usersResult.value?.users) ? usersResult.value.users : [];
      const certificates = certificatesResult.status === "fulfilled" && Array.isArray(certificatesResult.value?.certificates) ? certificatesResult.value.certificates : [];
      const forum = forumResult.status === "fulfilled" ? forumResult.value?.posts || forumResult.value?.topics || [] : [];
      const messagesUnread = messagesResult.status === "fulfilled" && typeof messagesResult.value?.unread === "number" ? messagesResult.value.unread : null;
      const trashTotal = trashResult.status === "fulfilled" && typeof trashResult.value?.total === "number" ? trashResult.value.total : null;
      setPartialError(requests.some((result) => result.status === "rejected" || result.value === null));
      setCounts({
        users: users.filter((item: { approvalStatus?: string; deletedAt?: string | null }) => item.approvalStatus === "pending" && !item.deletedAt).length,
        certificates: certificates.filter((item: { hasPdf?: boolean }) => !item.hasPdf).length,
        forum: Array.isArray(forum) ? forum.length : 0,
        messages: messagesUnread ?? 0,
        trash: trashTotal,
      });
      setLoading(false);
    };
    void loadCounts();
    return () => { mounted = false; };
  }, [reload]);

  const total = useMemo(() => Object.values(counts).reduce<number>((sum, value) => sum + (value ?? 0), 0), [counts]);
  const items = useMemo(() => [
    { key: "users", category: "records" as const, label: "Aprovações de usuários", description: "Cadastros aguardando análise", count: counts.users, href: "/admin/usuarios", icon: Users, tone: "amber" },
    { key: "certificates", category: "records" as const, label: "Certificados", description: "Registros sem PDF disponível", count: counts.certificates, href: "/admin/certificados", icon: FileSignature, tone: "red" },
    { key: "forum", category: "communication" as const, label: "Moderação do fórum", description: "Tópicos aguardando revisão", count: counts.forum, href: "/admin/forum", icon: MessageSquare, tone: "violet" },
    { key: "messages", category: "communication" as const, label: "Mensagens recebidas", description: "Contatos ainda não lidos", count: counts.messages, href: "/admin/mensagens", icon: AlertCircle, tone: "blue" },
    { key: "trash", category: "records" as const, label: "Itens na lixeira", description: "Cursos, turmas e materiais aguardando restauração ou exclusão", count: counts.trash, href: "/admin/cursos", icon: BookOpen, tone: "amber" },
    { key: "reviews", category: "communication" as const, label: "Avaliações de cursos", description: "Escolha um curso para responder avaliações", count: null, href: "/admin/reviews", icon: Star, tone: "amber" },
    { key: "blog-comments", category: "communication" as const, label: "Comentários do blog", description: "Revisar conversas e respostas editoriais", count: null, href: "/admin/reviews?mode=articles", icon: BookOpen, tone: "emerald" },
    { key: "external-classes", category: "academic" as const, label: "Turmas externas", description: "Calendário, alunos, notas e frequência", count: null, href: "/professor/turmas-externas", icon: CalendarDays, tone: "emerald" },
    { key: "tasks", category: "academic" as const, label: "Tarefas e prazos", description: "Criar, duplicar, revisar e corrigir atividades", count: null, href: "/professor/tarefas", icon: ClipboardList, tone: "indigo" },
    { key: "speaking", category: "academic" as const, label: "Speaking e progresso", description: "Avaliar gravações e acompanhar evolução", count: null, href: "/professor/progresso-aulas", icon: Mic2, tone: "cyan" },
    { key: "students", category: "academic" as const, label: "Operação acadêmica", description: "Alunos, certificados e acompanhamento docente", count: null, href: "/professor/alunos", icon: GraduationCap, tone: "orange" },
  ], [counts]);
  const visibleItems = useMemo(() => items
    .filter((item) => filter === "all" || item.category === filter)
    .sort((a, b) => {
      if (sort === "type") return a.label.localeCompare(b.label, "pt-BR");
      return (b.count ?? -1) - (a.count ?? -1);
    }), [filter, items, sort]);

  return (
    <section className="surface-card overflow-hidden rounded-lg border border-border/70 shadow-[0_16px_45px_rgba(15,23,42,0.06)]">
      <div className="flex flex-col gap-4 border-b border-border/70 bg-brand-50/80 p-5 dark:bg-primary/10 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-lg shadow-primary/20"><ShieldCheck size={21} /></div>
          <div>
            <p className="text-base font-black uppercase tracking-[0.18em] text-primary dark:text-brand-300">Central de Pendências</p>
            <h2 className="mt-1 text-xl font-black text-foreground">O que precisa da sua atenção</h2>
            <p className="mt-1 text-base leading-relaxed text-muted-foreground">Pendências, moderação e comunicação num lugar só — o que espera decisão sua vem primeiro.</p>
          </div>
        </div>
        <div className="flex min-h-11 items-center gap-2 rounded-lg border border-border/70 bg-background/80 px-3 py-2 text-base font-black text-foreground">
          {loading ? <Loader2 size={14} className="animate-spin text-primary" /> : total > 0 ? <span className="flex h-2 w-2 rounded-full bg-warn-500" /> : <CheckCircle2 size={15} className="text-success-600" />}
          {loading ? "Atualizando" : partialError ? "Consulta parcial" : total > 0 ? `${total} pendência(s)` : "Tudo em dia"}
        </div>
      </div>
      {partialError && !loading && <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-border/70 bg-warn-50 px-5 py-3 text-base font-semibold text-warn-900 dark:bg-warn-950/30 dark:text-warn-100"><p className="min-w-0 flex-1">Algumas filas não puderam ser consultadas agora; os números podem estar incompletos.</p><button type="button" onClick={() => { setLoading(true); setReload((value) => value + 1); }} className="inline-flex min-h-11 items-center rounded-lg border border-warn-300 bg-card px-4 py-2 text-base font-black text-warn-900 hover:bg-warn-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] dark:text-warn-100">Tentar de novo</button></div>}
      <div className="flex flex-col gap-3 border-b border-border/70 bg-background/35 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5" aria-label="Filtros das pendências">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {pendingFilters.map((option) => <button key={option.value} type="button" onClick={() => setFilter(option.value)} aria-pressed={filter === option.value} className={`min-h-11 rounded-lg px-3 text-base font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${filter === option.value ? "bg-primary text-white shadow-sm shadow-primary/20" : "border border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-primary dark:hover:text-brand-300"}`}>{option.label}</button>)}
        </div>
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-base font-bold text-muted-foreground">
          <span className="shrink-0">Ordenar</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as PendingSort)} className="min-w-0 flex-1 bg-transparent font-black text-foreground outline-none">
            <option value="priority">Maior prioridade</option>
            <option value="type">Tipo de operação</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2.5 p-3 sm:gap-3 sm:p-5 lg:grid-cols-4">
        {visibleItems.length === 0 ? <p className="empty-state col-span-2 text-base text-muted-foreground lg:col-span-4">Não há pendências nesta categoria.</p> : visibleItems.map(item => {
          const Icon = item.icon;
          const toneClasses = item.tone === "amber" ? "border-warn-200 bg-warn-50/70 text-warn-900 dark:border-warn-900/50 dark:bg-warn-950/20 dark:text-warn-100" : item.tone === "violet" ? "border-brand-100 bg-brand-50/70 text-stone-800 dark:border-stone-800/50 dark:bg-stone-900/20 dark:text-brand-50" : item.tone === "blue" ? "border-brand-100 bg-brand-50/70 text-stone-800 dark:border-stone-800/50 dark:bg-stone-900/20 dark:text-brand-50" : item.tone === "emerald" ? "border-success-200 bg-success-50/70 text-success-900 dark:border-success-900/50 dark:bg-success-950/20 dark:text-success-100" : item.tone === "indigo" ? "border-brand-100 bg-brand-50/70 text-stone-800 dark:border-stone-800/50 dark:bg-stone-900/20 dark:text-brand-50" : item.tone === "cyan" ? "border-brand-100 bg-brand-50/70 text-stone-800 dark:border-stone-800/50 dark:bg-stone-900/20 dark:text-brand-50" : item.tone === "orange" ? "border-warn-200 bg-warn-50/70 text-warn-900 dark:border-warn-900/50 dark:bg-warn-950/20 dark:text-warn-100" : "border-primary/25 bg-primary/5 text-brand-900 dark:border-brand-900/50 dark:bg-brand-950/20 dark:text-brand-100";
          return (
            <Link key={item.key} href={item.href} className={`group min-h-44 rounded-lg border p-3 transition hover:shadow-md active:scale-[0.99] sm:min-h-0 sm:p-4 ${toneClasses}`}>
              <div className="flex items-start justify-between gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-card/80 shadow-sm dark:bg-black/10 sm:h-9 sm:w-9"><Icon size={16} /></span><span className="text-xl font-black sm:text-2xl">{loading || item.count === null ? "—" : item.count}</span></div>
              <p className="mt-3 text-base font-black leading-snug">{item.label}</p>
              <p className="mt-1 text-base leading-relaxed opacity-75">{item.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-base font-black">{item.count === null ? "Abrir operação" : "Abrir fila"} <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" /></span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
