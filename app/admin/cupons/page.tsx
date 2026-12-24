"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgePercent, CalendarClock, ChevronLeft, ChevronRight, Copy, Loader2, Plus, Power, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/hooks/useAuth";
import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface CouponRecord {
  id: number;
  code: string;
  stripeCouponId: string;
  percentOff: string | null;
  amountOff: string | null;
  currency: string;
  maxRedemptions: number | null;
  redeemBy: string | null;
  active: boolean;
  createdAt: string;
}

export default function AdminCouponsPage() {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [code, setCode] = useState("");
  const [percentOff, setPercentOff] = useState("");
  const [amountOff, setAmountOff] = useState("");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [redeemBy, setRedeemBy] = useState("");

  const loadCoupons = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: String(page), pageSize: "20", status });
      if (search.trim()) params.set("search", search.trim());
      const response = await fetch(`/api/admin/coupons?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar os cupons.");
      setCoupons(payload.coupons || []);
      setLoadError(null);
      setHasLoaded(true);
      setHasMore(Boolean(payload.pagination?.hasMore));
    } catch (error) {
      // Erro ≠ nenhum cupom: banner com retry, lista anterior preservada.
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar os cupons.");
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar os cupons.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !isSuperadmin) {
      return;
    }
    const timer = window.setTimeout(() => void loadCoupons(), 300);
    return () => window.clearTimeout(timer);
  }, [authLoading, user, isSuperadmin, loadCoupons]);

  const resetForm = () => {
    setCode("");
    setPercentOff("");
    setAmountOff("");
    setMaxRedemptions("");
    setRedeemBy("");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      // Valor fixo é digitado em reais e convertido para centavos (inteiro)
      // só no envio; a validade vai em ISO com fuso, a partir do horário
      // local do navegador (datetime-local), sem depender do fuso do servidor.
      const amountOffCents = amountOff.trim() === "" ? "" : String(Math.round(Number(amountOff.replace(",", ".")) * 100));
      const redeemByIso = redeemBy ? new Date(redeemBy).toISOString() : "";
      const response = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, percentOff, amountOff: amountOffCents, maxRedemptions, redeemBy: redeemByIso }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível criar o cupom.");
      if (payload.synchronized && payload.stripePromotionCodeId) {
        toast.success("Cupom criado e sincronizado com o Stripe (código digitável ativo).");
      } else {
        toast.warning("Cupom registrado, mas o código digitável no Stripe não foi confirmado. Confira antes de divulgar o código.");
      }
      resetForm();
      setPage(1);
      await loadCoupons();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o cupom.");
    } finally {
      setSaving(false);
    }
  };

  const [pendingDeactivate, setPendingDeactivate] = useState<CouponRecord | null>(null);
  const handleDeactivate = async (coupon: CouponRecord) => {
    try {
      setDeactivatingId(coupon.id);
      const response = await fetch(`/api/admin/coupons/${coupon.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível desativar o cupom.");
      toast.success(`Cupom ${coupon.code} desativado.`);
      await loadCoupons();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível desativar o cupom.");
    } finally {
      setDeactivatingId(null);
    }
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      const response = await fetch("/api/admin/coupons/sync", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível sincronizar os cupons.");
      toast.success(
        `Sincronizado com o Stripe: ${payload.imported} importado(s), ${payload.updated} atualizado(s), ${payload.deactivated} inativado(s)` +
          `${payload.conflicts ? `, ${payload.conflicts} conflito(s) para conferir` : ""}.`,
      );
      await loadCoupons();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível sincronizar os cupons.");
    } finally {
      setSyncing(false);
    }
  };

  if (!authLoading && (!user || !isSuperadmin)) return <SuperadminOnlyNotice area="Stripe e cupons" />;
  if (authLoading || (loading && !hasLoaded)) {
    return <div className="site-shell flex min-h-screen items-center justify-center gap-3" role="status" aria-label="Carregando cupons"><Loader2 className="animate-spin text-primary" size={34} aria-hidden="true" /><p className="text-base font-semibold text-muted-foreground">Carregando cupons…</p></div>;
  }

  return (
    <div className="site-shell min-h-screen bg-background pb-16 text-foreground">
      <header className="border-b border-border bg-card">
        <div className="page-container py-8">
          <Link href="/admin" className="mb-4 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> Painel administrativo</Link>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div><p className="text-base font-black uppercase tracking-[0.2em] text-brand-700 dark:text-brand-200">Superadmin · Descontos e pagamentos (Stripe)</p><h1 className="mt-2 text-3xl font-black tracking-tight">Cupons e descontos</h1><p className="mt-2 max-w-2xl text-base text-muted-foreground">Eu crio os códigos de desconto e acompanho aqui. Nenhum cupom de demonstração é criado automaticamente.</p><span className="mt-3 inline-flex rounded-lg border border-brand-100 bg-brand-50 px-2.5 py-1 text-base font-black uppercase tracking-[0.1em] text-stone-800 dark:border-stone-800/60 dark:bg-stone-900/30 dark:text-brand-100">Acesso financeiro exclusivo</span></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void handleSync()} disabled={syncing} className="min-h-11 gap-2">{syncing ? <Loader2 className="animate-spin" size={15} /> : <RefreshCw size={15} />} Sincronizar com Stripe</Button>
              <Button variant="outline" onClick={() => void loadCoupons()} className="min-h-11 gap-2"><RefreshCw size={15} /> Atualizar</Button>
            </div>
          </div>
        </div>
      </header>

      <div className="page-container py-8">
        <section className="mb-6 grid gap-3 rounded-lg border border-brand-100 bg-brand-50/70 p-4 dark:border-stone-800/60 dark:bg-stone-900/20 sm:grid-cols-3 sm:p-5" aria-label="Fluxo seguro de cupons">
          <div><p className="text-base font-black uppercase tracking-[0.14em] text-brand-700 dark:text-brand-200">1 · Configurar</p><p className="mt-1 text-base font-semibold text-stone-900 dark:text-brand-50">Escolha um desconto percentual ou fixo; os dois não podem coexistir.</p></div>
          <div><p className="text-base font-black uppercase tracking-[0.14em] text-brand-700 dark:text-brand-200">2 · Limitar</p><p className="mt-1 text-base font-semibold text-stone-900 dark:text-brand-50">Defina resgates e validade quando a campanha exigir controle.</p></div>
          <div><p className="text-base font-black uppercase tracking-[0.14em] text-brand-700 dark:text-brand-200">3 · Acompanhar</p><p className="mt-1 text-base font-semibold text-stone-900 dark:text-brand-50">Cupom criado no painel do Stripe só libera acesso depois de sincronizar aqui. Desative quando necessário.</p></div>
        </section>
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/5 text-primary"><Plus size={20} /></div><div><h2 className="font-black">Novo cupom</h2><p className="text-base text-muted-foreground">Sincronizado no Stripe</p></div></div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div><label htmlFor="cupom-codigo" className="mb-1 block text-base font-bold text-muted-foreground">Código</label><Input id="cupom-codigo" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="Código privado" required maxLength={64} /></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label htmlFor="cupom-percentual" className="mb-1 block text-base font-bold text-muted-foreground">Percentual (%)</label><Input id="cupom-percentual" type="number" min="0.01" max="100" step="0.01" value={percentOff} onChange={(event) => { setPercentOff(event.target.value); setAmountOff(""); }} placeholder="10" /></div><div><label htmlFor="cupom-valor" className="mb-1 block text-base font-bold text-muted-foreground">Valor (R$)</label><Input id="cupom-valor" type="number" min="0.50" step="0.01" inputMode="decimal" value={amountOff} onChange={(event) => { setAmountOff(event.target.value); setPercentOff(""); }} placeholder="10,00" /></div></div>
            <div><label htmlFor="cupom-limite" className="mb-1 block text-base font-bold text-muted-foreground">Limite de resgates (opcional)</label><Input id="cupom-limite" type="number" min="1" step="1" value={maxRedemptions} onChange={(event) => setMaxRedemptions(event.target.value)} placeholder="Sem limite" /></div>
            <div><label htmlFor="cupom-expira" className="mb-1 block text-base font-bold text-muted-foreground">Expira em (opcional)</label><Input id="cupom-expira" type="datetime-local" value={redeemBy} onChange={(event) => setRedeemBy(event.target.value)} /></div>
            <div className="rounded-lg bg-muted/50 p-3 text-base leading-relaxed text-muted-foreground"><ShieldCheck className="mb-1 text-success-600" size={16} /> O Stripe valida o desconto no checkout. A plataforma não cria dados de teste nem libera acesso sem confirmação do pagamento.</div>
            <Button type="submit" disabled={saving} className="w-full gap-2 bg-primary font-bold text-white hover:bg-[#8F0E15]">{saving ? <Loader2 className="animate-spin" size={16} /> : <BadgePercent size={16} />} {saving ? "Criando..." : "Criar cupom"}</Button>
          </form>
        </section>

        <section aria-busy={loading} className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="font-black">Cupons registrados</h2><p className="text-base text-muted-foreground">20 registros por página</p></div><span className="rounded-lg bg-primary/5 px-3 py-1 text-base font-black text-primary">{coupons.length}</span></div>
          <div className="mb-5 grid gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]">
            <label className="relative block"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Buscar por código" aria-label="Buscar cupons por código" className="pl-9" /></label>
            <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setPage(1); }} aria-label="Filtrar cupons por status" className="h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold text-foreground"><option value="all">Todos os status</option><option value="active">Ativos</option><option value="inactive">Inativos</option></select>
            <Button type="button" variant="outline" onClick={() => { setSearch(""); setStatus("all"); setPage(1); }} className="h-11 font-bold">Limpar</Button>
          </div>
          {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-bold text-brand-800 dark:bg-primary/15 dark:text-brand-300"><p className="min-w-0 flex-1">{loadError} Isso não quer dizer que não haja cupom registrado.</p><button type="button" onClick={() => void loadCoupons()} className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-card px-4 py-2 text-base font-black text-primary hover:bg-primary/5">Tentar de novo</button></div>}
          {coupons.length === 0 && !loadError ? <div className="empty-state p-6 sm:p-10"><h3 className="text-lg font-black text-foreground">Nenhum cupom para estes filtros</h3><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Nenhum cupom corresponde à busca e ao status atuais. Limpe os filtros para ver todos os cupons registrados.</p><button type="button" onClick={() => { setSearch(""); setStatus("all"); setPage(1); }} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar filtros</button></div> : <div className="space-y-3">{coupons.map((coupon) => <article key={coupon.id} className="flex flex-col gap-4 rounded-lg border border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><code className="break-all rounded-lg bg-stone-800 px-2.5 py-1 text-base font-black tracking-wide text-white">{coupon.code}</code><button type="button" aria-label={`Copiar código do cupom ${coupon.code}`} onClick={() => { void navigator.clipboard?.writeText(coupon.code).then(() => toast.success("Código copiado.")).catch(() => toast.error("Não foi possível copiar o código.")); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-base font-bold text-foreground hover:bg-muted"><Copy size={15} aria-hidden="true" /> Copiar</button><span className={`rounded-lg px-2.5 py-1 text-base font-black uppercase ${coupon.active ? "bg-success-50 text-success-700" : "bg-muted text-muted-foreground"}`}>{coupon.active ? "Ativo" : "Inativo"}</span></div><p className="mt-2 text-base font-semibold">{coupon.percentOff ? `${coupon.percentOff}% de desconto` : `${(Number(coupon.amountOff || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: (coupon.currency || "brl").toUpperCase() })} de desconto`}</p><div className="mt-1 flex flex-wrap gap-3 text-base text-muted-foreground"><span className="inline-flex items-center gap-1"><CalendarClock size={13} /> Criado em {new Date(coupon.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}</span>{coupon.maxRedemptions && <span>Limite: {coupon.maxRedemptions}</span>}{coupon.redeemBy && <span>Expira: {new Date(coupon.redeemBy).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}</span>}</div></div>{coupon.active && <Button variant="destructive" onClick={() => setPendingDeactivate(coupon)} disabled={deactivatingId === coupon.id} className="min-h-11 w-full gap-2 font-bold sm:w-auto">{deactivatingId === coupon.id ? <Loader2 className="animate-spin" size={15} /> : <Power size={15} />} Desativar</Button>}</article>)}          </div>}
          <div className="mt-5 flex items-center justify-between border-t border-border pt-4"><span className="text-base text-muted-foreground">Página {page} · {coupons.length} registro(s) carregado(s)</span><div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1 || loading} aria-label="Página anterior" className="min-w-11"><ChevronLeft size={15} /></Button><Button type="button" variant="outline" onClick={() => setPage((current) => current + 1)} disabled={!hasMore || loading} aria-label="Próxima página" className="min-w-11"><ChevronRight size={15} /></Button></div></div>
        </section>
        </div>
      </div>
      <ConfirmDialog open={pendingDeactivate !== null} title="Desativar cupom?" description={pendingDeactivate ? `Desativar o cupom ${pendingDeactivate.code}? Novos resgates serão bloqueados no Stripe.` : ""} confirmLabel="Desativar cupom" busyLabel="Desativando…" busy={pendingDeactivate !== null && deactivatingId === pendingDeactivate.id} onCancel={() => setPendingDeactivate(null)} onConfirm={() => { const coupon = pendingDeactivate; setPendingDeactivate(null); if (coupon) void handleDeactivate(coupon); }} />
    </div>
  );
}
