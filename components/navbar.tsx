"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState, useRef } from "react";
import { Heart, Menu, X, LogIn, LayoutDashboard, LogOut, User, Receipt, Moon, Sun, Eye, Check, Palette, Laptop } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import { StreakBadge } from "@/components/streak-badge";
import { BRAND_ASSETS } from "@/lib/brand-assets";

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
  const { data: session } = useSession();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const themeDropdownRef = useRef<HTMLDivElement>(null);

  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system" | "contrast">("light");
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (themeDropdownRef.current && !themeDropdownRef.current.contains(e.target as Node)) {
        setThemeDropdownOpen(false);
      }
    };
    const closeDropdownsOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setUserDropdownOpen(false);
      setThemeDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", closeDropdownsOnEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", closeDropdownsOnEscape);
    };
  }, []);

  // Atalho de teclado Alt+C para Alto Contraste
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        setThemeMode((prev) => {
          const next = prev === "contrast" ? "system" : "contrast";
          applyTheme(next);
          return next;
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const applyTheme = (mode: "light" | "dark" | "system" | "contrast", notify = true) => {
    setThemeMode(mode);
    localStorage.setItem("themeMode", mode);

    const root = document.documentElement;
    root.classList.remove("dark", "high-contrast");

    if (mode === "contrast") {
      root.classList.add("high-contrast", "dark");
      if (notify) setToastMessage("Modo de Alto Contraste ativado (Atalho: Alt+C).");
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

  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (href: string) => `relative flex min-h-11 items-center rounded-full px-3.5 py-2 text-[13px] font-bold transition-all hover:-translate-y-0.5 ${isActive(href) ? "bg-primary/5 text-brand-800 shadow-sm ring-1 ring-primary/30 dark:bg-primary/15 dark:text-brand-300 dark:ring-brand-500/30" : "text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-[#262626] hover:text-primary dark:hover:text-brand-300"}`;

  return (
    <>
      {toastMessage && (
        <aside aria-label="Notificação do sistema" className="fixed bottom-24 right-5 z-50 max-sm:bottom-28 bg-[#262626] dark:bg-muted text-white dark:text-foreground px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5 border border-[#404040] dark:border-border">
          <Check size={16} className="text-success-400 dark:text-success-600 shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      {isOpen && <button type="button" tabIndex={-1} aria-label="Fechar menu de navegação" onClick={() => setIsOpen(false)} className="fixed inset-0 top-[4.75rem] z-40 cursor-default bg-[#262626]/25 backdrop-blur-[1px] lg:hidden" />}
      <nav aria-label="Navegação principal" className={`fixed left-0 right-0 top-0 z-50 w-full border-b transition-all duration-300 ${scrolled ? "border-[#E5E7EB]/80 bg-[#FFFFFF]/90 shadow-[0_12px_40px_rgba(51,51,51,0.08)] backdrop-blur-2xl dark:border-[#404040] dark:bg-[#262626]/90" : "border-[#E5E7EB]/60 bg-[#FFFFFF]/95 shadow-[0_8px_30px_rgba(51,51,51,0.04)] backdrop-blur-xl dark:border-[#404040]/70 dark:bg-[#262626]/95"}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-[4.75rem] items-center justify-between gap-4">
            <Link href="/" className="group shrink-0 rounded-2xl border border-[#E5E7EB]/70 bg-[#FFFFFF]/95 px-2.5 py-1.5 shadow-[0_8px_22px_rgba(51,51,51,0.06)] transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-brand-700 dark:border-[#404040] dark:bg-[#FFFFFF]" aria-label="Anderson Palafoz — página inicial">
              <Image
                src={BRAND_ASSETS.horizontal}
                alt="Anderson Palafoz — Professor de Inglês"
                width={1809}
                height={555}
                sizes="(max-width: 640px) 180px, 220px"
                quality={85}
                priority
                className="h-9 w-auto max-w-full object-contain sm:h-10"
              />
            </Link>

            <div className="hidden items-center gap-1.5 lg:flex" aria-label="Navegação principal">
              {navLinks.map((link) => <Link key={link.href} href={link.href} aria-current={isActive(link.href) ? "page" : undefined} className={linkClass(link.href)}>{link.label}</Link>)}
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              {/* Dropdown de Temas (Claro, Escuro, Sistema, Alto Contraste) */}
              <div className="relative" ref={themeDropdownRef}>
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-border dark:border-border bg-white dark:bg-muted px-3.5 text-xs font-bold text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:shadow-sm"
                  aria-expanded={themeDropdownOpen}
                  aria-haspopup="menu"
                  aria-label="Opções de tema e acessibilidade"
                  title="Alterar tema visual"
                >
                  <Palette size={16} className="text-primary dark:text-brand-300" />
                  <span>{themeMode === "light" ? "Claro" : themeMode === "dark" ? "Escuro" : themeMode === "contrast" ? "Alto Contraste" : "Automático"}</span>
                </button>

                {themeDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 space-y-1">
                    <button
                      type="button"
                      onClick={() => { applyTheme("light"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${themeMode === "light" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Sun size={15} /> Modo Claro
                    </button>
                    <button
                      type="button"
                      onClick={() => { applyTheme("dark"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${themeMode === "dark" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Moon size={15} /> Modo Escuro
                    </button>
                    <button
                      type="button"
                      onClick={() => { applyTheme("system"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${themeMode === "system" ? "bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Laptop size={15} /> Automático
                    </button>
                    <button
                      type="button"
                      onClick={() => { applyTheme("contrast"); setThemeDropdownOpen(false); }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${themeMode === "contrast" ? "bg-primary/10 dark:bg-brand-950/80 text-brand-900 dark:text-brand-200" : "text-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-[#404040]"}`}
                    >
                      <Eye size={15} /> Alto Contraste (Alt+C)
                    </button>
                  </div>
                )}
              </div>

              {session ? <>
                <Link href="/dashboard/desejos" aria-label={`Abrir Meus cursos salvos${wishlistCount ? `, ${wishlistCount} cursos salvos` : ""}`} className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary ${wishlistPulse ? "animate-pulse" : ""}`}>
                  <Heart size={17} className={wishlistCount > 0 || wishlistPulse ? "fill-brand-600 text-primary" : ""} />
                  {wishlistCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] font-black leading-5 text-white">{wishlistCount > 99 ? "99+" : wishlistCount}</span>}
                </Link>
                <NotificationBell />
                {/* Links de Professor e Admin movidos estritamente para o dashboard conforme solicitado */}
                <Link href="/dashboard" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#B5121B] px-4 text-xs font-black text-white shadow-sm shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-[#A81E1E]"><LayoutDashboard size={15} /> Minha área</Link>
                
                {/* Indicador de Ofensiva Diária (Streak) Dinâmico */}
                <StreakBadge />

                {/* Menu de Avatar com Dropdown */}
                <div className="relative ml-1" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 rounded-full border border-border dark:border-border bg-white dark:bg-muted p-1 pl-2 transition hover:border-primary/25 hover:shadow-sm"
                    aria-expanded={userDropdownOpen}
                    aria-haspopup="menu"
                    aria-label="Menu da conta"
                  >
                    <span className="text-xs font-bold text-foreground dark:text-muted-foreground max-w-[100px] truncate">{session.user?.name || "Conta"}</span>
                    {session.user?.image ? (
                      <Image src={session.user.image} alt={session.user?.name || "Avatar"} width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      <div className="h-7 w-7 rounded-full bg-primary/10 dark:bg-primary/15 text-primary dark:text-brand-300 flex items-center justify-center font-bold text-xs">
                        {session.user?.name ? session.user.name.charAt(0).toUpperCase() : "U"}
                      </div>
                    )}
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-border dark:border-border bg-white dark:bg-card p-2 shadow-xl z-50 animate-in fade-in zoom-in-95">
                      <div className="px-3 py-2 border-b border-border dark:border-border">
                        <p className="text-xs font-bold text-foreground dark:text-foreground truncate">{session.user?.name || "Usuário"}</p>
                        <p className="text-[11px] text-muted-foreground dark:text-muted-foreground truncate">{session.user?.email}</p>
                      </div>
                      <div className="py-1">
                        <Link href="/dashboard/perfil" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <User size={15} /> Meu Perfil
                        </Link>
                        <Link href="/dashboard/perfil" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <Receipt size={15} /> Faturamento e Recibos
                        </Link>
                        <Link href="/dashboard" onClick={() => setUserDropdownOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary">
                          <LayoutDashboard size={15} /> Painel do Aluno
                        </Link>
                      </div>
                      <div className="border-t border-border dark:border-border pt-1">
                        <button
                          type="button"
                          onClick={() => { setUserDropdownOpen(false); void signOut(); }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-primary dark:text-brand-300 hover:bg-primary/5 dark:hover:bg-primary/10"
                        >
                          <LogOut size={15} /> Sair da conta
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </> : <Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-black text-white shadow-sm shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-[#A81E1E]"><LogIn size={16} /> Entrar</Link>}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => applyTheme(themeMode === "contrast" ? "system" : "contrast")}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition ${themeMode === "contrast" ? "bg-brand-500 text-white border-brand-600" : "border-border dark:border-border text-foreground dark:text-muted-foreground"}`}
                aria-label="Alto contraste"
              >
                <Eye size={17} />
              </button>
              <button
                type="button"
                onClick={() => applyTheme(themeMode === "dark" ? "light" : "dark")}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground"
                aria-label="Alternar tema"
              >
                {themeMode === "dark" ? <Sun size={17} className="text-brand-400" /> : <Moon size={17} />}
              </button>
              <button type="button" onClick={() => setIsOpen((open) => !open)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary" aria-label={isOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={isOpen} aria-controls="mobile-navigation">
                {isOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            </div>
          </div>

          {isOpen && <div id="mobile-navigation" aria-label="Menu de navegação" className="my-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-3xl border border-[#E5E7EB]/80 bg-[#FFFFFF]/95 px-2 py-4 shadow-[0_20px_50px_rgba(51,51,51,0.12)] backdrop-blur-xl dark:border-[#404040] dark:bg-[#262626]/95 lg:hidden">
            {session && <Link href="/dashboard" onClick={() => setIsOpen(false)} className="mb-3 flex min-h-12 items-center justify-between rounded-full bg-primary px-3.5 py-3 text-sm font-black text-white shadow-sm shadow-primary/20"><span className="flex items-center gap-2"><LayoutDashboard size={18} /> Minha Área</span><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-100">Painel</span></Link>}
            <div className="grid gap-1">
              {navLinks.map((link) => <Link key={link.href} href={link.href} aria-current={isActive(link.href) ? "page" : undefined} className={linkClass(link.href)} onClick={() => setIsOpen(false)}>{link.label}</Link>)}
            </div>
            <div className="mt-3 grid gap-2 border-t border-border dark:border-border pt-3">
              {session ? <>
                <Link href="/dashboard/desejos" onClick={() => setIsOpen(false)} className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary"><span className="flex items-center gap-2"><Heart size={17} className={wishlistCount > 0 ? "fill-brand-600 text-primary" : ""} /> Meus cursos salvos</span>{wishlistCount > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-black text-white">{wishlistCount}</span>}</Link>
                <Link href="/dashboard/perfil" onClick={() => setIsOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-bold text-foreground dark:text-muted-foreground hover:bg-primary/5 dark:hover:bg-primary/10 hover:text-primary"><User size={17} /> Meu Perfil e Faturamento</Link>
                <button type="button" onClick={() => signOut()} className="flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold text-primary dark:text-brand-300 hover:bg-primary/5 dark:hover:bg-primary/10"><LogOut size={17} /> Sair</button>
              </> : <Link href="/login" onClick={() => setIsOpen(false)} className="flex items-center gap-2 rounded-full bg-primary px-3 py-3 text-sm font-black text-white"><LogIn size={17} /> Entrar</Link>}
            </div>
          </div>}
        </div>
      </nav>
    </>
  );
}
