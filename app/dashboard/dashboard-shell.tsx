"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  BookOpen,
  CheckSquare,
  Library,
  Calendar,
  Award,
  FileText,
  User,
  Menu,
  X,
  LogOut,
  Heart,
  Bell,
  Home,
  GraduationCap,
  Shield,
  Sparkles,
  HelpCircle,
  BarChart3,
  TrendingUp,
  ClipboardCheck,
  FileSignature,
  FolderKanban,
  MessageSquare,
  WalletCards,
  Users,
  Layers3,
  Mic,
  NotebookPen,
  Map,
  ShoppingBag,
  MessagesSquare,
  Star,
  ChevronDown,
} from "lucide-react";
import { getEffectiveRole, roleLabel, isTeacherOrAdminRole } from "@/lib/role-capabilities";
import { RolePreviewToolbar, useRolePreview } from "@/components/role-preview";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { useModalA11y } from "@/components/use-modal-a11y";

type NavigationItem = {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: typeof BookOpen;
  exact?: boolean;
};

// Reorganização Fase 2A por tarefa (23/12/2026): mesma lista de rotas,
// agrupada pelo que a pessoa veio fazer — começar, estudar, conta/conquistas.
const studentStartItems: NavigationItem[] = [
  { href: "/dashboard", label: "Minha área", mobileLabel: "Painel", icon: BookOpen, exact: true },
  { href: "/dashboard/atividades", label: "Atividades", mobileLabel: "Tarefas", icon: CheckSquare },
  { href: "/dashboard/calendario", label: "Calendário", mobileLabel: "Agenda", icon: Calendar },
  { href: "/dashboard/speaking", label: "Prática de speaking", icon: Mic },
  { href: "/dashboard/trilha", label: "Revisões recomendadas", icon: Map },
];

const studentStudyItems: NavigationItem[] = [
  { href: "/dashboard/cursos", label: "Meus cursos", icon: BookOpen },
  { href: "/dashboard/meus-cursos", label: "Turmas externas", icon: GraduationCap },
  { href: "/dashboard/turmas-internas", label: "Minhas turmas", icon: Layers3 },
  { href: "/dashboard/aluno-externo", label: "Área externa", icon: GraduationCap },
  { href: "/dashboard/biblioteca", label: "Biblioteca", icon: Library },
  { href: "/forum", label: "Fórum de dúvidas", icon: MessagesSquare },
];

const studentAccountItems: NavigationItem[] = [
  { href: "/dashboard/notificacoes", label: "Notificações", icon: Bell },
  { href: "/dashboard/desejos", label: "Meus cursos salvos", icon: Heart },
  { href: "/dashboard/anotacoes", label: "Minhas anotações", icon: NotebookPen },
  { href: "/dashboard/compras", label: "Minhas compras", icon: ShoppingBag },
  { href: "/dashboard/contratos", label: "Meus contratos", icon: FileSignature },
  { href: "/dashboard/perfil", label: "Perfil", icon: User },
];

const studentAchievementItems: NavigationItem[] = [
  { href: "/dashboard/perfil#medals-title", label: "Medalhas", icon: Award },
  { href: "/dashboard/certificados", label: "Certificados", icon: Award },
  { href: "/dashboard/historico", label: "Histórico", icon: FileText },
];

const studentLearnItems: NavigationItem[] = [...studentStartItems, ...studentStudyItems];
const studentNavItems: NavigationItem[] = [...studentLearnItems, ...studentAccountItems, ...studentAchievementItems];

const teacherTodayItems: NavigationItem[] = [
  { href: "/professor", label: "Visão docente", mobileLabel: "Painel", icon: GraduationCap, exact: true },
  { href: "/professor/tarefas", label: "Tarefas", icon: ClipboardCheck },
  { href: "/professor/writing", label: "Writing", icon: ClipboardCheck },
  { href: "/professor/pilotos", label: "Molde de lições", icon: ClipboardCheck },
  { href: "/professor/progresso-aulas", label: "Progresso de aulas", icon: BarChart3 },
];

const teacherClassItems: NavigationItem[] = [
  { href: "/professor/turmas-internas", label: "Turmas internas", mobileLabel: "Turmas", icon: Layers3 },
  { href: "/professor/turmas-externas", label: "Turmas externas", icon: FolderKanban },
  { href: "/professor/alunos", label: "Solicitações de alunos", mobileLabel: "Alunos", icon: Users },
];

const teacherContentItems: NavigationItem[] = [
  { href: "/professor/cursos", label: "Cursos que leciono", icon: BookOpen },
  { href: "/professor/materiais", label: "Meus materiais", icon: Library },
  { href: "/professor/certificados", label: "Certificados dos alunos", icon: Award },
  { href: "/professor/contratos", label: "Contratos dos alunos", icon: FileSignature },
];

const teacherNavItems: NavigationItem[] = [...teacherTodayItems, ...teacherClassItems, ...teacherContentItems];

const adminTodayItems: NavigationItem[] = [
  { href: "/admin", label: "Visão administrativa", mobileLabel: "Admin", icon: Shield, exact: true },
  { href: "/admin/usuarios", label: "Pessoas e acessos", mobileLabel: "Pessoas", icon: Users },
  { href: "/admin/mensagens", label: "Mensagens", mobileLabel: "Recados", icon: MessageSquare },
  { href: "/admin/chamada", label: "Chamada", icon: CheckSquare },
];

const adminTeachingItems: NavigationItem[] = [
  { href: "/admin/cursos", label: "Cursos do catálogo", icon: BookOpen },
  { href: "/admin/aulas", label: "Aulas e materiais de apoio", icon: BookOpen },
  { href: "/admin/materiais", label: "Materiais da biblioteca", icon: Library },
  { href: "/admin/avaliacoes", label: "Provas e questões", icon: ClipboardCheck },
  { href: "/admin/certificados", label: "Certificados emitidos", mobileLabel: "Certificados", icon: FileSignature },
  { href: "/admin/contratos", label: "Contratos", icon: FileSignature },
  { href: "/admin/medalhas", label: "Medalhas do sistema", mobileLabel: "Medalhas", icon: Award },
];

const adminCommunityItems: NavigationItem[] = [
  { href: "/admin/blog", label: "Conteúdo e blog", mobileLabel: "Blog", icon: FileText },
  { href: "/admin/forum", label: "Moderação do fórum", icon: MessagesSquare },
  { href: "/admin/reviews", label: "Moderação de comentários", icon: Star },
  { href: "/admin/anotacoes", label: "Anotações dos alunos", icon: FileText },
];

const adminFollowItems: NavigationItem[] = [
  { href: "/admin/relatorios-academicos", label: "Relatórios acadêmicos", mobileLabel: "Dados", icon: BarChart3 },
  { href: "/admin/relatorios", label: "Estatísticas gerais", mobileLabel: "Estatísticas", icon: TrendingUp },
  { href: "/professor/alunos/diretorio", label: "Diretório e ficha única", mobileLabel: "Diretório", icon: Users },
];

// F7 (24/12/2026): "/admin/relatorios" (estatísticas gerais: usuários,
// cursos, matrículas) e "/admin/relatorios-academicos" (progresso dos
// alunos) são telas diferentes — as duas têm entrada própria no menu,
// sem apagar nem redirecionar nenhuma.
const adminNavItems: NavigationItem[] = [
  ...adminTodayItems,
  ...adminTeachingItems,
  ...adminCommunityItems,
  ...adminFollowItems,
];

// Itens cujas APIs exigem requireSuperAdmin (cupons, auditoria, atividades,
// matrículas e liberação de acesso) ficam só nesta seção: admin comum não
// vê no menu o que o servidor barraria com 403.
const superadminNavItems: NavigationItem[] = [
  { href: "/admin/cupons", label: "Stripe e cupons", mobileLabel: "Cupons", icon: WalletCards },
  { href: "/admin/auditoria", label: "Auditoria", mobileLabel: "Auditoria", icon: Shield },
  { href: "/admin/atividades", label: "Histórico de atividades", icon: CheckSquare },
  { href: "/admin/matriculas", label: "Matrículas", icon: ClipboardCheck },
  { href: "/admin/liberacao-acesso", label: "Liberação de acesso", icon: Shield },
  { href: "/admin/gramatica-a2", label: "Gramática A2 (mídia)", mobileLabel: "Gramática A2", icon: Library },
];

// Mesmo recorte da navbar pública (F9): logado também alcança Planos e
// Teste de nível sem sair do painel. F7 (24/12/2026): o fórum ganhou
// entrada na área do aluno e no rodapé; gramática segue via Materiais.
const publicNavItems: NavigationItem[] = [
  { href: "/", label: "Início", icon: Home, exact: true },
  { href: "/sobre", label: "Sobre", icon: User },
  { href: "/cursos", label: "Cursos", icon: GraduationCap },
  { href: "/planos", label: "Planos", icon: WalletCards },
  { href: "/materiais", label: "Materiais", icon: Library },
  { href: "/teste-de-nivel", label: "Teste de nível", icon: ClipboardCheck },
  { href: "/blog", label: "Blog", icon: FileText },
  { href: "/contato", label: "Contato", icon: MessageSquare },
];

function getInitials(name?: string | null) {
  if (!name) return "?";
  const partes = name.trim().split(/\s+/);
  const primeiras = partes.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "");
  return primeiras.join("") || "?";
}

const AVATAR_CACHE_KEY_PREFIX = "dashboard_sidebar_avatar_v2";

function getAvatarCacheKey(email?: string | null) {
  const normalizedEmail = email?.trim().toLowerCase();
  return normalizedEmail
    ? `${AVATAR_CACHE_KEY_PREFIX}:${encodeURIComponent(normalizedEmail)}`
    : null;
}

function readCachedAvatarUrl(email?: string | null) {
  const cacheKey = getAvatarCacheKey(email);
  if (!cacheKey) return null;
  try {
    return window.localStorage.getItem(cacheKey);
  } catch {
    return null;
  }
}

function cacheAvatarUrl(email: string | null | undefined, url: string | null) {
  const cacheKey = getAvatarCacheKey(email);
  if (!cacheKey) return;
  try {
    if (url) window.localStorage.setItem(cacheKey, url);
    else window.localStorage.removeItem(cacheKey);
  } catch {
    // O avatar continua funcional quando o armazenamento local não está disponível.
  }
}

export default function DashboardLayout({
  children,
  initialAvatarUrl = null,
}: {
  children: React.ReactNode;
  initialAvatarUrl?: string | null;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [currentHash, setCurrentHash] = useState("");
  const [wishlistCount, setWishlistCount] = useState(0);
  const [wishlistPulse, setWishlistPulse] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(!initialAvatarUrl);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const { data: session } = useSession();
  const { visibleRole } = useRolePreview();

  useEffect(() => {
    let mounted = true;
    let pulseTimer: number | undefined;

    const loadWishlistCount = async () => {
      try {
        const response = await fetch("/api/wishlist", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (mounted) setWishlistCount(Array.isArray(data.items) ? data.items.length : 0);
      } catch {
        // Ignorado
      }
    };

    const handleWishlistChange = (event: Event) => {
      const detail = (event as CustomEvent<{ saved?: boolean }>).detail;
      setWishlistCount((current) => Math.max(0, current + (detail?.saved ? 1 : -1)));
      setWishlistPulse(true);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => setWishlistPulse(false), 700);
    };

    void loadWishlistCount();
    window.addEventListener("wishlist:changed", handleWishlistChange);

    // Verificar se é o primeiro acesso para o tour guiado
    const hasSeenTour = localStorage.getItem("dashboard_tour_seen");
    const tourTimer = !hasSeenTour && isTeacherOrAdminRole(session?.user?.role)
      ? window.setTimeout(() => setShowTour(true), 0)
      : undefined;

    return () => {
      mounted = false;
      if (pulseTimer) window.clearTimeout(pulseTimer);
      if (tourTimer) window.clearTimeout(tourTimer);
      window.removeEventListener("wishlist:changed", handleWishlistChange);
    };
  }, [session?.user?.role]);

  useEffect(() => {
    if (!sidebarOpen || !window.matchMedia("(max-width: 767px)").matches) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [sidebarOpen]);

  useEffect(() => {
    let active = true;
    let stateTimer: number | undefined;
    if (!session?.user?.email) {
      stateTimer = window.setTimeout(() => setAvatarLoading(false), 0);
      return () => {
        active = false;
        if (stateTimer) window.clearTimeout(stateTimer);
      };
    }
    const sessionEmail = session.user.email;
    const cachedAvatarUrl = readCachedAvatarUrl(sessionEmail);
    const immediateAvatarUrl = initialAvatarUrl || session.user?.avatarUrl || session.user?.image || cachedAvatarUrl || null;

    stateTimer = window.setTimeout(() => {
      if (!active) return;
      if (immediateAvatarUrl) {
        setAvatarUrl((current) => current || immediateAvatarUrl);
        setAvatarLoading(false);
      } else {
        setAvatarLoading(true);
      }
    }, 0);

    fetch("/api/user/profile", { cache: "default" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((payload) => {
        const profileAvatarUrl = payload?.user?.avatarUrl || null;
        if (profileAvatarUrl) cacheAvatarUrl(sessionEmail, profileAvatarUrl);
        if (active) {
          const nextUrl = profileAvatarUrl || immediateAvatarUrl;
          setAvatarUrl(profileAvatarUrl || immediateAvatarUrl);
          setAvatarLoadFailed(false);
          if (!nextUrl) setAvatarLoading(false);
        }
      })
      .catch(() => { if (active) setAvatarLoading(false); });
    return () => {
      active = false;
      if (stateTimer) window.clearTimeout(stateTimer);
    };
  }, [initialAvatarUrl, session?.user?.avatarUrl, session?.user?.email, session?.user?.image]);

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setAvatarUploading(true);
    try {
      const response = await fetch("/api/user/profile", { method: "PUT", body: formData });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar a foto.");
      const nextAvatarUrl = payload.user?.avatarUrl || null;
      cacheAvatarUrl(session?.user?.email, nextAvatarUrl);
      setAvatarUrl(nextAvatarUrl);
      setAvatarLoadFailed(false);
      setAvatarLoading(false);
      toast.success("Foto de perfil atualizada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao atualizar a foto.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const closeTour = () => {
    localStorage.setItem("dashboard_tour_seen", "true");
    setShowTour(false);
  };

  const tourPanelRef = useModalA11y(showTour, closeTour);

  useEffect(() => {
    const syncHash = () => setCurrentHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  // A trilha de um curso (/dashboard/meus-cursos/<id>/trilha) pertence a
  // "Meus cursos", não a "Turmas externas" (/dashboard/meus-cursos).
  const isCourseTrailRoute = /^\/dashboard\/meus-cursos\/\d+\/trilha$/.test(pathname ?? "");
  const matchesRoute = (href: string, exact?: boolean) => {
    const [hrefPath, hrefHash] = href.split("#");
    if (isCourseTrailRoute) return hrefPath === "/dashboard/cursos";
    if (hrefHash) return pathname === hrefPath && currentHash === `#${hrefHash}`;
    if (hrefPath === "/dashboard/perfil" && currentHash === "#medals-title") return false;
    return exact
      ? pathname === hrefPath
      : pathname === hrefPath || Boolean(pathname?.startsWith(hrefPath + "/"));
  };

  const actualRole = getEffectiveRole({ email: session?.user?.email, role: session?.user?.role });
  const canTeach = visibleRole === "professor" || visibleRole === "admin" || visibleRole === "superadmin";
  const canAdminister = visibleRole === "admin" || visibleRole === "superadmin";
  const sections = [
    { label: "Começar agora", items: studentStartItems },
    { label: "Meus estudos", items: studentStudyItems },
    { label: "Conta", items: studentAccountItems },
    { label: "Conquistas", items: studentAchievementItems },
    ...(canTeach ? [
      { label: "Docência — hoje", items: teacherTodayItems },
      { label: "Docência — turmas e alunos", items: teacherClassItems },
      { label: "Docência — conteúdo", items: teacherContentItems },
    ] : []),
    ...(canAdminister ? [
      { label: "Administração — hoje", items: adminTodayItems },
      { label: "Administração — ensino", items: adminTeachingItems },
      { label: "Administração — comunidade", items: adminCommunityItems },
      { label: "Administração — acompanhamento", items: adminFollowItems },
    ] : []),
    ...(visibleRole === "superadmin" ? [{ label: "Superadministração", items: superadminNavItems }] : []),
  ];
  // D3/D15: a área da rota atual vem primeiro; as demais ficam recolhidas
  // (só o cabeçalho), sem remover nenhum item. "Mais" no mobile abre esta
  // mesma lista já ordenada/recolhida, não as 13 seções abertas.
  const currentArea = pathname?.startsWith("/admin") ? "Administração"
    : pathname?.startsWith("/professor") ? "Docência"
    : "Aluno";
  const areaOf = (label: string) => label.startsWith("Administração") || label === "Superadministração" ? "Administração"
    : label.startsWith("Docência") ? "Docência" : "Aluno";
  const orderedSections = [...sections].sort((a, b) =>
    Number(areaOf(b.label) === currentArea) - Number(areaOf(a.label) === currentArea));
  const allNavItems = sections.flatMap((section) => section.items);
  // Só o destino mais específico acende: /professor/alunos não fica ativo
  // junto com /professor/alunos/diretorio, nem /dashboard com subrotas.
  const activeHref = [...allNavItems, ...publicNavItems]
    .filter((item) => matchesRoute(item.href, item.exact))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const isActive = (href: string) => href === activeHref;
  const activeTitle = isCourseTrailRoute
    ? "Trilha do curso"
    : [...allNavItems, ...publicNavItems].find(item => isActive(item.href))?.label || "Minha Área";
  const shortRoleLabel = visibleRole === "superadmin" ? "Superadmin" : roleLabel(visibleRole);
  const roleBadgeColor = visibleRole === "superadmin" ? "bg-brand-600 text-white" : visibleRole === "admin" ? "bg-primary text-white" : visibleRole === "professor" ? "bg-warn-700 text-white" : "bg-success-600 text-white";
  const pickNav = (items: NavigationItem[], hrefs: string[]) =>
    hrefs.map((href) => items.find((item) => item.href === href)).filter((item): item is NavigationItem => Boolean(item));
  const mobileNavItems = visibleRole === "admin" || visibleRole === "superadmin"
    ? pickNav(adminNavItems, ["/admin", "/admin/usuarios", "/admin/mensagens", "/admin/relatorios-academicos"])
    : visibleRole === "professor"
      ? pickNav(teacherNavItems, ["/professor", "/professor/turmas-internas", "/professor/alunos", "/professor/tarefas"])
      : pickNav(studentNavItems, ["/dashboard", "/dashboard/cursos", "/dashboard/atividades", "/dashboard/calendario"]);
  const mobileOverflowItems = allNavItems.filter(item => !mobileNavItems.some(primaryItem => primaryItem.href === item.href));
  const hasMobileOverflowActive = mobileOverflowItems.some(item => isActive(item.href));
  const displayedAvatarUrl = !avatarLoadFailed ? (avatarUrl || session?.user?.image || null) : null;
  const activeSectionLabel = sections.find((section) => section.items.some((item) => isActive(item.href)))?.label;
  useEffect(() => {
    if (!activeSectionLabel) return;
    const timer = window.setTimeout(() => {
      setOpenSections((current) => current[activeSectionLabel] ? current : { ...current, [activeSectionLabel]: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeSectionLabel]);
  const defaultOpenSection = visibleRole === "superadmin" || visibleRole === "admin"
    ? "Administração — hoje"
    : visibleRole === "professor" ? "Docência — hoje" : "Começar agora";
  const isSectionOpen = (label: string) => openSections[label] ?? (label === defaultOpenSection || label === activeSectionLabel);

  return (
    <div className="dashboard-frame flex min-h-[100dvh] bg-background text-foreground md:h-[100dvh] md:overflow-hidden">
      {/* Tour Guiado Modal */}
      {showTour && (
        <div className="modal-overlay animate-in fade-in" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeTour(); }}>
          <div ref={tourPanelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="dashboard-tour-title" className="modal-panel outline-none bg-card text-card-foreground max-w-md w-full rounded-lg p-6 border border-border shadow-lg relative space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary text-white flex items-center justify-center font-bold">
                <Sparkles size={20} />
              </div>
              <div>
                <h3 id="dashboard-tour-title" className="font-bold text-lg">Te mostro rapidinho onde fica tudo</h3>
                <p className="text-base text-muted-foreground">Um tour rapidinho pela sua área</p>
              </div>
            </div>
            <p className="text-base text-muted-foreground leading-relaxed">
              Eu organizei tudo por tarefa numa barra lateral só: começar agora, estudos, conta e conquistas — e, conforme o seu acesso, docência e administração também por tarefa.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeTour}
                className="inline-flex min-h-11 items-center bg-primary text-white px-5 py-2.5 rounded-lg text-base font-bold shadow-sm hover:bg-[#8F0E15] transition"
              >
                Entendi, começar!
              </button>
            </div>
          </div>
        </div>
      )}

          <aside
            id="dashboard-mobile-navigation"
            className={`dashboard-sidebar ${sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full"} md:visible md:translate-x-0 fixed md:sticky md:top-0 z-40 flex h-[100dvh] w-[19rem] max-w-[92vw] shrink-0 flex-col overflow-x-clip shadow-sm transition-transform md:w-64 xl:w-80`}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-2">
          <Link href="/" onClick={() => setSidebarOpen(false)} className="flex min-w-0 flex-1 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white" aria-label="Anderson Palafoz — voltar à página inicial">
            <span className="brand-logo shrink-0 p-1"><Image src={BRAND_ASSETS.iconOutline} alt="" width={528} height={493} sizes="52px" quality={100} className="h-9 w-9 object-contain" /></span>
            <span className="min-w-0">
              <span className="block break-words text-base font-black leading-tight tracking-tight text-white">Anderson Palafoz</span>
              <span className="block text-base font-semibold leading-tight text-white/85 [@media(max-height:640px)]:hidden">Professor de Inglês</span>
            </span>
          </Link>
          <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Fechar menu" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:hidden">
            <X size={24} aria-hidden="true" />
          </button>
        </div>
        <div className="mx-3 mt-2 flex shrink-0 items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
          <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleAvatarChange} />
          <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading} aria-label="Alterar foto de perfil" title="Clique para alterar sua foto" className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-primary text-white font-semibold shadow-sm transition hover:ring-4 hover:ring-brand-100 disabled:cursor-wait disabled:opacity-70">
            {/* eslint-disable-next-line @next/next/no-img-element -- avatar do usuário com origem livre (upload/Google) e fallback onError próprio */}
            {displayedAvatarUrl ? <><img src={displayedAvatarUrl} alt={`Foto de perfil de ${session?.user?.name || "usuário"}`} width={56} height={56} loading="lazy" fetchPriority="low" decoding="async" className={`h-full w-full object-cover transition-opacity duration-200 ${avatarLoading ? "opacity-0" : "opacity-100"}`} onLoad={() => setAvatarLoading(false)} onError={() => { cacheAvatarUrl(session?.user?.email, null); setAvatarLoadFailed(true); setAvatarLoading(false); }} />{avatarLoading && <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-border dark:bg-muted" />}</> : avatarLoading ? <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-border dark:bg-muted" /> : <span aria-hidden="true">{getInitials(session?.user?.name)}</span>}
            {avatarUploading && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-base">...</span>}
          </button>
          <div className="min-w-0 flex-1">
            <p className="break-words text-base font-bold leading-snug text-white" title={session?.user?.name || undefined}>{session?.user?.name || "Aluno"}</p>
            <p className="break-words text-base leading-tight text-white/80 [overflow-wrap:anywhere]" title={session?.user?.email || undefined}>{session?.user?.email ? <>{session.user.email.split("@")[0]}@<wbr />{session.user.email.split("@").slice(1).join("@")}</> : null}</p>
            <span className={`mt-1 inline-flex max-w-full items-center break-words rounded-md px-2 py-0.5 text-left text-base font-black uppercase leading-tight tracking-wide ${roleBadgeColor}`}>
              {shortRoleLabel}
            </span>
          </div>
        </div>

        {actualRole === "superadmin" && <div className="shrink-0 px-3 pt-2"><RolePreviewToolbar /></div>}

        <nav className="min-h-0 min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-3 py-2 [scrollbar-gutter:stable]" aria-label="Menu da área protegida">
          {orderedSections.map((section) => (
            <section key={section.label} className="space-y-1.5" aria-label={section.label}>
              <div className="flex items-center justify-between px-3">
                <button type="button" aria-expanded={isSectionOpen(section.label)} onClick={() => setOpenSections((current) => ({ ...current, [section.label]: !isSectionOpen(section.label) }))} className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left">
                  <span className="min-w-0 break-words text-base font-black uppercase leading-snug tracking-[0.06em] text-white/70">{section.label}</span>
                  <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-white/85 transition-transform ${isSectionOpen(section.label) ? "rotate-180" : ""}`} />
                </button>
                <span className="flex items-center gap-2">
                  {section.label === "Docência — hoje" && <button type="button" onClick={() => setShowTour(true)} className="-my-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-white/85 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" title="Ver orientação da navegação" aria-label="Ver orientação da navegação"><HelpCircle size={20} aria-hidden="true" /></button>}
                </span>
              </div>
              {isSectionOpen(section.label) && section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                const showWishlistBadge = item.href === "/dashboard/desejos" && wishlistCount > 0;
                return (
                  <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)} aria-current={active ? "page" : undefined}>
                    <div className={`flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 text-base font-semibold leading-snug transition-colors ${active ? "bg-primary text-white shadow-md" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
                      <Icon size={19} aria-hidden="true" className={`shrink-0 ${item.href === "/dashboard/desejos" && wishlistPulse ? "animate-pulse" : ""}`} />
                      <span className="min-w-0 flex-1 break-words">{item.label}</span>
                      {showWishlistBadge && <span aria-label={`${wishlistCount} curso(s) salvo(s)`} className={`min-w-7 min-h-7 px-1.5 py-0.5 rounded-full bg-white text-[#B5121B] text-base font-black inline-flex items-center justify-center ${wishlistPulse ? "animate-bounce" : ""}`}>{wishlistCount > 99 ? "99+" : wishlistCount}</span>}
                    </div>
                  </Link>
                );
              })}
            </section>
          ))}
          <section className="space-y-1.5 border-t border-border/70 pt-4" aria-label="Menu principal do site">
            <div className="px-3">
              <button type="button" aria-expanded={Boolean(openSections["Menu principal do site"])} onClick={() => setOpenSections((current) => ({ ...current, "Menu principal do site": !current["Menu principal do site"] }))} className="flex min-h-11 w-full items-center justify-between gap-2 text-left">
                <span className="text-base font-black uppercase tracking-[0.04em] text-muted-foreground">Menu principal do site</span>
                <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-muted-foreground transition-transform ${openSections["Menu principal do site"] ? "rotate-180" : ""}`} />
              </button>
            </div>
            {openSections["Menu principal do site"] && publicNavItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link key={`public-${item.href}`} href={item.href} onClick={() => setSidebarOpen(false)} aria-current={active ? "page" : undefined}>
                  <div className={`flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 text-base font-semibold leading-snug transition-colors ${active ? "bg-primary text-white shadow-md" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
                    <Icon size={19} aria-hidden="true" className="shrink-0" />
                    <span className="min-w-0 flex-1 break-words">{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </section>
        </nav>

        <div className="grid shrink-0 grid-cols-2 gap-1 border-t border-white/10 p-2">
          <Link
            href="/"
            onClick={() => setSidebarOpen(false)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2 text-base font-semibold text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Home size={19} aria-hidden="true" />
            Ver site
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 py-2 text-base font-semibold text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LogOut size={19} aria-hidden="true" />
            Sair
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-visible md:overflow-hidden">
        <header className="dashboard-panel-topbar hidden min-h-[4.75rem] items-center justify-between border-b border-border/70 px-6 py-3 text-card-foreground md:flex lg:px-8">
          <div className="min-w-0">
            <p className="text-base font-black uppercase tracking-[0.04em] text-muted-foreground">Área protegida</p>
            <p className="truncate text-lg font-black text-foreground">{activeTitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <NotificationBell />
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-base font-bold text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 hover:text-primary dark:hover:bg-primary/15 dark:hover:text-brand-300">
              <Home size={15} /> Ver site
            </Link>
          </div>
        </header>
        <header className="dashboard-topbar flex items-center justify-between gap-3 border-b border-border/70 px-3 py-2.5 text-card-foreground shadow-sm md:hidden">
          <div className="min-w-0"><p className="truncate text-base font-black text-foreground">{activeTitle}</p></div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            <NotificationBell />
            <Link
              href="/"
              aria-label="Voltar para a página inicial do site"
              title="Página inicial do site"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border p-2.5 text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-primary/15 dark:hover:text-brand-300"
            >
              <Home size={21} aria-hidden="true" />
              <span className="sr-only">Página inicial</span>
            </Link>
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border p-2.5 text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 hover:text-primary dark:hover:bg-primary/15 dark:hover:text-brand-300" aria-label={sidebarOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={sidebarOpen} aria-controls="dashboard-mobile-navigation">
              {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </header>

        <main className="dashboard-content min-h-0 flex-1 overflow-visible p-3 pb-32 sm:p-5 sm:pb-28 md:overflow-y-auto md:p-6 md:pb-8 xl:p-8">
          <div className="mx-auto min-w-0 max-w-7xl">{children}</div>
        </main>
      </div>

      <nav className="dashboard-bottom-nav fixed inset-x-2 bottom-2 z-30 grid grid-cols-5 rounded-lg border border-border bg-card p-1 shadow-[6px_6px_0_rgba(181,18,27,0.16)] md:hidden" aria-label="Atalhos e menu principal mobile">
        {mobileNavItems.map(item => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[4.25rem] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-center text-base font-bold leading-[1.05] tracking-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] ${active ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              <Icon size={20} />
              <span className="max-w-full break-words">{item.mobileLabel || item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir todas as funções disponíveis"
          aria-expanded={sidebarOpen}
          aria-controls="dashboard-mobile-navigation"
          className={`flex min-h-[4.25rem] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-center text-base font-bold leading-[1.05] tracking-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] ${hasMobileOverflowActive || sidebarOpen ? "bg-primary text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
        >
          <Menu size={20} />
          <span className="max-w-full whitespace-nowrap">Mais</span>
        </button>
      </nav>

      {sidebarOpen && <button type="button" tabIndex={-1} aria-label="Fechar menu de navegação" className="fixed inset-0 z-30 cursor-default bg-stone-900/40 md:hidden" onClick={() => setSidebarOpen(false)} />}
    </div>
  );
}
