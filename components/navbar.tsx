"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState, useRef } from "react";
import { Heart, Menu, X, LogIn, LayoutDashboard, LogOut, User, Receipt, Moon, Sun, Eye, Check, Palette, Laptop, CalendarCheck2, Home } from "lucide-react";
import { track } from "@vercel/analytics";
import dynamic from "next/dynamic";

// Só aparecem logado: fora do bundle inicial do visitante (B8).
const NotificationBell = dynamic(() => import("@/components/notification-bell").then((m) => m.NotificationBell), { ssr: false });
const StreakBadge = dynamic(() => import("@/components/streak-badge").then((m) => m.StreakBadge), { ssr: false });
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { CartLink } from "@/components/cart-link";

const navLinks = [
  { href: "/", label: "Início" },
  { href: "/sobre", label: "Sobre" },
  { href: "/cursos", label: "Cursos" },
  { href: "/planos", label: "Planos" },
  { href: "/materiais", label: "Materiais" },
  { href: "/teste-de-nivel", label: "Teste de nível" },
  { href: "/blog", label: "Blog" },
  { href: "/contato", label: "Contato" },
];

export function Navbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [wishlistPulse, setWishlistPulse] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: session, status: sessionStatus } = useSession();
  // Enquanto a sessão ainda não resolveu, session é null também para quem
  // está logado: tratar esse instante como "deslogado" fazia o botão
  // "Entrar" piscar nas páginas públicas até o /api/auth/session voltar.
  // Nesse intervalo a área da conta mostra só um esqueleto neutro, sem
  // prometer login nem área logada. Se já há sessão (ex.: update), ela
  // continua visível e nenhum esqueleto aparece.
  const showSessionPlaceholder = sessionStatus === "loading" && !session;
  const dropdownRef = useRef<HTMLDivElement>(null);
  const themeDropdownRef = useRef<HTMLDivElement>(null);
  const mobileThemeDropdownRef = useRef<HTMLDivElement>(null);

  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system" | "contrast">("system");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOpen(false);
    setUserDropdownOpen(false);
    setThemeDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const nav = document.querySelector('nav[aria-label="Navegação principal"]');
      if (!nav) return;
      const focusable = Array.from(nav.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
        .filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      document.querySelector<HTMLElement>('[aria-controls="mobile-navigation"]')?.focus();
    };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapTab);

    return () => {
      window.removeEventListener("keydown", trapTab);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => { setScrolled(window.scrollY > 20); ticking = false; });
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
      if ((!themeDropdownRef.current || !themeDropdownRef.current.contains(e.target as Node)) && (!mobileThemeDropdownRef.current || !mobileThemeDropdownRef.current.contains(e.target as Node))) {
        setThemeDropdownOpen(false);
      }
    };
    const closeDropdownsOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const openMenu = document.querySelector('[role="menu"]');
      const trigger = openMenu?.id
        ? document.querySelector<HTMLElement>(`[aria-controls="${openMenu.id}"]`)
        : null;
      setUserDropdownOpen(false);
      setThemeDropdownOpen(false);
      trigger?.focus();
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", closeDropdownsOnEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", closeDropdownsOnEscape);
    };
  }, []);

  // Sem atalho global Alt+C (B15): colidia com atalhos do usuário/leitor
  // de tela; alto contraste fica no menu de tema.

  const applyTheme = (mode: "light" | "dark" | "system" | "contrast", notify = true) => {
    setThemeMode(mode);
    localStorage.setItem("themeMode", mode);

    const root = document.documentElement;
    root.classList.remove("dark", "high-contrast");

    if (mode === "contrast") {
      root.classList.add("high-contrast", "dark");
      if (notify) setToastMessage("Modo de Alto Contraste ativado.");
    } else if (mode === "dark") {
      root.classList.add("dark");
      if (notify) setToastMessage("Modo Escuro ativado.");
    } else if (mode === "light") {
      if (notify) setToastMessage("Modo Claro ativado.");
    } else {
      // System
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (prefersDark) root.classList.add("dark");
      if (notify) setToastMessage(`Tema ajustado automaticamente para o modo ${prefersDark ? "escuro" : "claro"} (Preferência do Sistema).`);
    }

      if (!notify) return;
      const t = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(t);
  };

  useEffect(() => {
    const storedMode = localStorage.getItem("themeMode") as "light" | "dark" | "system" | "contrast" | null;
    if (storedMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza o estado com o tema já aplicado pelo script inline/localStorage
      applyTheme(storedMode, false);
    } else {
      applyTheme("system", false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let timer: number | undefined;
    const load = async () => {
      if (!session) { setWishlistCount(0); return; }
      try {
        const response = await fetch("/api/wishlist", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (mounted) setWishlistCount(Array.isArray(data.items) ? data.items.length : 0);
      } catch {
        // Ignorado
      }
    };
    const handleChange = (event: Event) => {
      const detail = (event as CustomEvent<{ saved?: boolean }>).detail;
      setWishlistCount((current) => Math.max(0, current + (detail?.saved ? 1 : -1)));
      setWishlistPulse(true);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setWishlistPulse(false), 700);
    };
    void load();
    window.addEventListener("wishlist:changed", handleChange);
    return () => {
      mounted = false;
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("wishlist:changed", handleChange);
    };
  }, [session]);


  // Setas/Home/End nos menus (role=menu promete esse comportamento — B16).
  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])'));
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0
      : event.key === "End" ? items.length - 1
      : event.key === "ArrowDown" ? (current + 1) % items.length
      : (current - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/cursos") return ["/cursos", "/objetivos", "/salvador", "/niveis"].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
    if (href === "/contato") return ["/contato", "/faq", "/verificar"].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const linkClass = (href: string) => `relative flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-base font-bold transition-colors 2xl:px-3 ${isActive(href) ? "bg-primary/5 text-brand-800 shadow-sm ring-1 ring-primary/30 dark:bg-primary/15 dark:text-brand-300 dark:ring-brand-500/30" : "text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-[#262626] hover:text-primary dark:hover:text-brand-300"}`;

  // Esqueleto neutro da área da conta enquanto a sessão resolve: reserva
  // a altura/largura aproximada do botão para não deslocar o cabeçalho,
  // sem texto nem link de login/logado antes da resposta.
  const sessionPlaceholder = (className: string) => (
    <span role="status" aria-busy="true" aria-label="Verificando sua sessão" className={`shrink-0 rounded-lg bg-muted motion-safe:animate-pulse ${className}`}>
      <span className="sr-only">Verificando sua sessão…</span>
    </span>
  );

  return (
    <>
      {toastMessage && (
        <aside role="status" aria-label="Notificação do sistema" className="fixed bottom-24 left-4 right-4 z-50 max-w-[calc(100vw-2rem)] bg-[#262626] dark:bg-muted text-white dark:text-foreground px-4 py-3 rounded-2xl shadow-2xl text-base font-bold sm:left-auto sm:right-5 sm:max-w-sm max-sm:bottom-28 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5 border border-[#404040] dark:border-border">
          <Check size={16} className="text-success-400 dark:text-success-600 shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      {isOpen && <button type="button" tabIndex={-1} aria-label="Fechar menu de navegação" onClick={() => setIsOpen(false)} className={`fixed inset-0 top-[5rem] z-40 cursor-default bg-[#262626]/25 backdrop-blur-[1px] ${session ? "min-[1440px]:hidden" : "xl:hidden"}`} />}
      <nav aria-label="Navegação principal" className={`fixed left-0 right-0 top-0 z-50 w-full border-b-2 border-[#B5121B] bg-white/95 backdrop-blur transition-shadow duration-300 dark:border-[#404040] dark:bg-[#262626]/95 ${scrolled ? "shadow-[0_8px_24px_rgba(38,38,38,0.12)]" : "shadow-none"}`}>
        <div className="mx-auto w-full max-w-[96rem] px-2 min-[380px]:px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-[5rem] min-w-0 items-center justify-between gap-2 sm:gap-4">
            <Link href="/" className="brand-logo group shrink-0 px-2 py-1.5 focus-visible:outline-brand-700" aria-label="Anderson Palafoz — página inicial">
              <Image
                src={BRAND_ASSETS.compact}
                alt=""
                width={820}
                height={200}
                sizes="(max-width: 379px) 118px, (max-width: 639px) 150px, (max-width: 1279px) 168px, 188px"
                quality={85}
                priority
                className="h-auto w-[118px] object-contain min-[380px]:w-[150px] sm:w-[168px] xl:w-[188px] dark:hidden"
              />
              <Image
                src={BRAND_ASSETS.compactOutline}
                alt=""
                aria-hidden="true"
                width={820}
                height={200}
                sizes="(max-width: 379px) 118px, (max-width: 639px) 150px, (max-width: 1279px) 168px, 188px"
                quality={85}
                                className="hidden h-auto w-[118px] object-contain min-[380px]:w-[150px] sm:w-[168px] xl:w-[188px] dark:block"
              />
            </Link>

            <div className={`hidden shrink-0 items-center gap-0.5 ${session ? "min-[1440px]:flex" : "xl:flex"} 2xl:gap-1`}>
              {navLinks.map((link) => <Link key={link.href} href={link.href} aria-current={isActive(link.href) ? "page" : undefined} className={linkClass(link.href)}>{link.href === "/" && <Home size={17} aria-hidden="true" />}{link.label}</Link>)}
            </div>

            <div className={`hidden shrink-0 items-center gap-1.5 ${session ? "min-[1440px]:flex" : "xl:flex"} 2xl:gap-2`}>
              {/* Dropdown de Temas (Claro, Escuro, Sistema, Alto Contraste) */}
              <div className="relative" ref={themeDropdownRef}>
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-border dark:border-border bg-white dark:bg-muted px-3 text-base font-bold text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:shadow-sm"
                  aria-expanded={themeDropdownOpen}
                  aria-haspopup="menu"
                  aria-controls="theme-menu"
                  aria-label="Opções de tema e acessibilidade"
                  title="Alterar tema visual"
                >
                  <Palette size={16} className="text-primary dark:text-brand-300" />
                  <span className="hidden min-[1700px]:inline">{themeMode === "light" ? "Claro" : themeMode === "dark" ? "Escuro" : themeMode === "contrast" ? "Alto Contraste" : "Automático"}</span>
                </button>

                {themeDropdownOpen && (
                  <div id="theme-menu" role="menu" onKeyDown={handleMenuKeyDown} aria-label="Tema e acessibilidade" className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 space-y-1">
                    <button
                      type="button"
                      role="menuitemradio" aria-checked={themeMode === "light"} onClick={() => { applyTheme("light"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "light" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Sun size={15} aria-hidden="true" /> Modo Claro
                    </button>
                    <button
                      type="button"
                      role="menuitemradio" aria-checked={themeMode === "dark"} onClick={() => { applyTheme("dark"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "dark" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Moon size={15} aria-hidden="true" /> Modo Escuro
                    </button>
                    <button
                      type="button"
                      role="menuitemradio" aria-checked={themeMode === "system"} onClick={() => { applyTheme("system"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "system" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Laptop size={15} aria-hidden="true" /> Automático
                    </button>
                    <button
                      type="button"
                      role="menuitemradio" aria-checked={themeMode === "contrast"} onClick={() => { applyTheme("contrast"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "contrast" ? "bg-primary/10 dark:bg-brand-950/80 text-brand-900 dark:text-brand-200" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Eye size={15} aria-hidden="true" /> Alto Contraste
                    </button>
                  </div>
                )}
              </div>

              {session ? <>
                <Link href="/dashboard/desejos" aria-label={`Abrir Meus cursos salvos${wishlistCount ? `, ${wishlistCount} cursos salvos` : ""}`} className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary ${wishlistPulse ? "animate-pulse" : ""}`}>
                  <Heart size={17} className={wishlistCount > 0 || wishlistPulse ? "fill-brand-600 text-primary" : ""} />
                  {wishlistCount > 0 && <span className="absolute -right-2 -top-2 min-w-6 rounded-full bg-primary px-1.5 py-0.5 text-center text-base font-black leading-6 text-white">{wishlistCount > 99 ? "99+" : wishlistCount}</span>}
                </Link>
                <CartLink /><NotificationBell />
                {/* Links de Professor e Admin movidos estritamente para o dashboard conforme solicitado */}
                <Link href="/dashboard" className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#B5121B] px-3 text-base font-black text-white shadow-sm shadow-primary/20 transition hover:bg-[#A81E1E]"><LayoutDashboard size={15} aria-hidden="true" /> Minha área</Link>
                
                {/* Indicador de Ofensiva Diária (Streak) Dinâmico */}
                <span className="hidden min-[1700px]:inline-flex"><StreakBadge /></span>

                {/* Menu de Avatar com Dropdown */}
                <div className="relative ml-1" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 rounded-lg border border-border dark:border-border bg-white dark:bg-muted p-1 pl-2 transition hover:border-primary/25 hover:shadow-sm"
                    aria-expanded={userDropdownOpen}
                    aria-haspopup="menu"
                    aria-controls="account-menu"
                    aria-label="Menu da conta"
                  >
                    <span className="hidden max-w-20 truncate text-base font-bold text-foreground dark:text-muted-foreground min-[1700px]:block">{session.user?.name || "Conta"}</span>
                    {session.user?.image ? (
                      <Image src={session.user.image} alt={session.user?.name || "Avatar"} width={32} height={32} className="h-8 w-8 shrink-0 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 dark:bg-primary/15 text-base font-bold text-primary dark:text-brand-300">
                        {session.user?.name ? session.user.name.charAt(0).toUpperCase() : "U"}
                      </div>
                    )}
                  </button>

                  {userDropdownOpen && (
                    <div id="account-menu" role="menu" onKeyDown={handleMenuKeyDown} aria-label="Menu da conta" className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-2 shadow-xl z-50 animate-in fade-in zoom-in-95">
                      <div className="px-3 py-2 border-b border-border dark:border-border">
                        <p className="truncate text-base font-bold text-foreground">{session.user?.name || "Usuário"}</p>
                        <p className="break-all text-base text-muted-foreground">{session.user?.email}</p>
                      </div>
                      <div className="py-1">
                        <Link role="menuitem" href="/dashboard/perfil" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <User size={15} aria-hidden="true" /> Meu Perfil
                        </Link>
                        <Link role="menuitem" href="/dashboard/perfil" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <Receipt size={15} aria-hidden="true" /> Faturamento e Recibos
                        </Link>
                        <Link role="menuitem" href="/dashboard" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <LayoutDashboard size={15} aria-hidden="true" /> Painel do Aluno
                        </Link>
                      </div>
                      <div className="border-t border-border dark:border-border pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => { setUserDropdownOpen(false); void signOut(); }}
                          className="flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold text-primary dark:text-brand-300 hover:bg-primary/5 dark:hover:bg-primary/10"
                        >
                          <LogOut size={15} aria-hidden="true" /> Sair da conta
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </> : showSessionPlaceholder ? sessionPlaceholder("inline-flex h-11 w-[7.5rem]") : <>
                <Link href="/contato#experimental" onClick={() => track("trial_cta_click", { placement: "header" })} className="hidden h-11 items-center gap-2 whitespace-nowrap rounded-lg border border-primary px-4 text-base font-black text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-brand-300 dark:text-brand-300 dark:hover:bg-primary/15 min-[1440px]:inline-flex"><CalendarCheck2 size={16} /><span className="min-[1600px]:hidden">Experimental</span><span className="hidden min-[1600px]:inline">Experimental gratuita</span></Link>
                <Link href="/login" className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-lg bg-primary px-5 text-base font-black text-white shadow-sm shadow-primary/20 transition hover:bg-[#A81E1E]"><LogIn size={16} /> Entrar</Link>
              </>}
            </div>

            <div className={`flex shrink-0 items-center gap-1.5 sm:gap-2 ${session ? "min-[1440px]:hidden" : "xl:hidden"}`}><CartLink />
              {showSessionPlaceholder ? sessionPlaceholder("inline-flex h-11 w-11 min-[480px]:w-28") : (
                <Link href={session ? "/dashboard" : "/login"} className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-base font-black text-white shadow-sm shadow-primary/20 transition hover:bg-[#A81E1E] sm:px-4">
                  {session ? <LayoutDashboard size={16} /> : <LogIn size={16} />}
                  <span className="hidden min-[480px]:inline">{session ? "Minha área" : "Entrar"}</span>
                  <span className="sr-only min-[480px]:hidden">{session ? "Área" : "Entrar"}</span>
                </Link>
              )}
              <div className="relative hidden min-[380px]:block" ref={mobileThemeDropdownRef}>
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground"
                  aria-expanded={themeDropdownOpen}
                  aria-haspopup="menu"
                  aria-controls="theme-menu-mobile"
                  aria-label="Tema e contraste"
                  title="Tema e contraste"
                >
                  <Palette size={17} className="text-primary dark:text-brand-300" />
                </button>
                {themeDropdownOpen && (
                  <div id="theme-menu-mobile" role="menu" onKeyDown={handleMenuKeyDown} aria-label="Tema e acessibilidade" className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 space-y-1">
                    <button type="button" role="menuitemradio" aria-checked={themeMode === "light"} onClick={() => { applyTheme("light"); setThemeDropdownOpen(false); }} className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "light" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}><Sun size={15} aria-hidden="true" /> Modo Claro</button>
                    <button type="button" role="menuitemradio" aria-checked={themeMode === "dark"} onClick={() => { applyTheme("dark"); setThemeDropdownOpen(false); }} className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "dark" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}><Moon size={15} aria-hidden="true" /> Modo Escuro</button>
                    <button type="button" role="menuitemradio" aria-checked={themeMode === "system"} onClick={() => { applyTheme("system"); setThemeDropdownOpen(false); }} className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "system" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}><Laptop size={15} aria-hidden="true" /> Automático</button>
                    <button type="button" role="menuitemradio" aria-checked={themeMode === "contrast"} onClick={() => { applyTheme("contrast"); setThemeDropdownOpen(false); }} className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 text-base font-bold transition-colors ${themeMode === "contrast" ? "bg-primary/10 dark:bg-brand-950/80 text-brand-900 dark:text-brand-200" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}><Eye size={15} aria-hidden="true" /> Alto Contraste</button>
                  </div>
                )}
              </div>
              <button type="button" onClick={() => setIsOpen((open) => !open)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary" aria-label={isOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={isOpen} aria-controls="mobile-navigation">
                {isOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            </div>
          </div>

          {isOpen && <div id="mobile-navigation" role="navigation" aria-label="Menu de navegação" className={`my-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-lg border border-[#E5E7EB] bg-white px-2 py-3 shadow-[0_18px_40px_rgba(38,38,38,0.16)] dark:border-[#404040] dark:bg-[#262626] sm:px-3 sm:py-4 ${session ? "min-[1440px]:hidden" : "xl:hidden"}`}>
            {session && <Link href="/dashboard" onClick={() => setIsOpen(false)} className="mb-3 flex min-h-12 items-center justify-between gap-3 rounded-lg bg-primary px-4 py-3 text-base font-black text-white shadow-sm shadow-primary/20"><span className="flex items-center gap-2"><LayoutDashboard size={18} /> Minha Área</span><span className="text-base font-bold text-brand-100">Painel</span></Link>}
            <div className="grid gap-1 min-[560px]:grid-cols-2">
              {navLinks.map((link) => <Link key={link.href} href={link.href} aria-current={isActive(link.href) ? "page" : undefined} className={linkClass(link.href)} onClick={() => setIsOpen(false)}>{link.href === "/" && <Home size={17} aria-hidden="true" />}{link.label}</Link>)}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 dark:border-border min-[380px]:hidden" aria-label="Tema e acessibilidade">
              {([["light","Claro"],["dark","Escuro"],["system","Automático"],["contrast","Contraste"]] as const).map(([mode,label]) => (
                <button key={mode} type="button" aria-pressed={themeMode === mode} onClick={() => applyTheme(mode)} className={`min-h-11 rounded-xl px-3 py-2 text-base font-bold ${themeMode === mode ? "bg-primary/10 text-primary dark:bg-primary/20 dark:text-brand-300" : "text-foreground hover:bg-muted dark:text-muted-foreground"}`}>{label}</button>
              ))}
            </div>
            <div className="mt-3 grid gap-2 border-t border-border dark:border-border pt-3">
              {session ? <>
                <Link href="/dashboard/desejos" onClick={() => setIsOpen(false)} className="flex items-center justify-between min-h-12 rounded-xl px-3 py-3 text-base font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary"><span className="flex items-center gap-2"><Heart size={17} className={wishlistCount > 0 ? "fill-brand-600 text-primary" : ""} /> Meus cursos salvos</span>{wishlistCount > 0 && <span className="min-w-7 rounded-full bg-primary px-2 py-0.5 text-center text-base font-black text-white">{wishlistCount}</span>}</Link>
                <Link href="/dashboard/perfil" onClick={() => setIsOpen(false)} className="flex items-center gap-2 min-h-12 rounded-xl px-3 py-3 text-base font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary"><User size={17} /> Meu Perfil e Faturamento</Link>
                <button type="button" onClick={() => signOut()} className="flex items-center gap-2 min-h-12 rounded-xl px-3 py-3 text-left text-base font-bold text-primary dark:text-brand-300 hover:bg-primary/5 dark:hover:bg-primary/10"><LogOut size={17} /> Sair</button>
              </> : showSessionPlaceholder ? sessionPlaceholder("block min-h-12 w-full") : <>
                <Link href="/contato#experimental" onClick={() => { track("trial_cta_click", { placement: "mobile-menu" }); setIsOpen(false); }} className="flex items-center gap-2 min-h-12 rounded-lg bg-primary px-4 py-3 text-base font-black text-white"><CalendarCheck2 size={17} /> Aula experimental gratuita</Link>
                <Link href="/login" onClick={() => setIsOpen(false)} className="flex items-center gap-2 min-h-12 rounded-lg border border-primary px-4 py-3 text-base font-black text-primary dark:border-brand-300 dark:text-brand-300"><LogIn size={17} /> Entrar</Link>
              </>}
            </div>
          </div>}
        </div>
      </nav>
    </>
  );
}
