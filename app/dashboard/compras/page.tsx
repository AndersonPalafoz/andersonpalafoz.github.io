"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Receipt, Download, RefreshCw, CheckCircle2, Printer, Search, ArrowUpDown, Filter, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createTablePdf, downloadPdf } from "@/lib/pdf-export";
import { paymentStatusLabel, subscriptionStatusLabel } from "@/lib/status-labels";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { escapeCsvCell } from "@/lib/csv";

interface Purchase {
  id: number;
  checkoutSessionId: string | null;
  purchasedAt: string | null;
  course: { id: number; title: string; level: string };
  payment: { amountTotal: number | null; currency: string | null; paymentStatus: string | null; receiptUrl?: string | null } | null;
  paymentError?: string | null;
  progress: number;
}
interface Subscription { id: string; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null; price: number | null; currency: string | null; }


export default function PurchasesAndSubscriptionsPage() {
  const [activeTab, setActiveTab] = useState<"purchases" | "subscriptions">("purchases");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);
  const [cancellingSubscription, setCancellingSubscription] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscriptionsError, setSubscriptionsError] = useState<string | null>(null);
  const [subscriptionsRetry, setSubscriptionsRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/stripe/purchases", { signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Não foi possível carregar o histórico.");
          if (!controller.signal.aborted) setPurchases(payload.purchases || []);
        } catch (reason) {
          if (!controller.signal.aborted) {
            const message = reason instanceof Error ? reason.message : "Erro ao carregar compras.";
            setError(message);
            toast.error("Não foi possível carregar o histórico de compras.", { description: message });
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const filteredPurchases = useMemo(() => purchases
    .filter((item) => item.course.title.toLowerCase().includes(searchTerm.toLowerCase()) || (item.checkoutSessionId || "não verificado").toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      const left = sortBy === "date" ? new Date(a.purchasedAt || "").getTime() : (a.payment?.amountTotal || 0);
      const right = sortBy === "date" ? new Date(b.purchasedAt || "").getTime() : (b.payment?.amountTotal || 0);
      return sortOrder === "desc" ? right - left : left - right;
    }), [purchases, searchTerm, sortBy, sortOrder]);

  useEffect(() => {
    if (activeTab !== "subscriptions") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          setLoadingSubscriptions(true);
          setSubscriptionsError(null);
          const response = await fetch("/api/stripe/subscriptions", { signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Não foi possível carregar assinaturas.");
          if (!controller.signal.aborted) setSubscriptions(payload.subscriptions || []);
        } catch (reason) {
          if (!controller.signal.aborted) { const message = reason instanceof Error ? reason.message : "Tente novamente em alguns instantes."; setSubscriptionsError(message); toast.error("Não foi possível carregar as assinaturas.", { description: message }); }
        } finally {
          if (!controller.signal.aborted) setLoadingSubscriptions(false);
        }
      })();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, subscriptionsRetry]);
  const formatAmount = (purchase: Purchase) => purchase.payment?.amountTotal == null || !purchase.payment.currency ? "Valor não verificado" : (purchase.payment.amountTotal / 100).toLocaleString("pt-BR", { style: "currency", currency: purchase.payment.currency.toUpperCase() });
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const cancelSubscription = async (subscriptionId: string) => { setCancellingSubscription(subscriptionId); try { const response = await fetch(`/api/stripe/subscriptions/${subscriptionId}`, { method: "POST" }); const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar a assinatura."); setSubscriptions((current) => current.map((subscription) => subscription.id === subscriptionId ? { ...subscription, cancelAtPeriodEnd: payload.subscription.cancelAtPeriodEnd } : subscription)); toast.success("Cancelamento agendado no Stripe."); } catch (error) { toast.error(error instanceof Error ? error.message : "Erro ao atualizar assinatura."); } finally { setCancellingSubscription(null); } };

  const handleExportCSV = () => {
    const headers = "ID,Sessao Stripe,Curso,Valor,Data,Status\n";
    const rows = filteredPurchases.map((p) => [p.id, p.checkoutSessionId || "não verificado", p.course.title, formatAmount(p), new Date(p.purchasedAt || "").toLocaleDateString("pt-BR"), p.payment?.paymentStatus || "unverified"].map(escapeCsvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([headers + rows], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = `historico-compras-${Date.now()}.csv`; link.click(); URL.revokeObjectURL(url); toast.success("Histórico exportado em CSV.");
  };

  const handleExportPDF = async () => {
    if (filteredPurchases.length === 0) {
      toast.error("Não há compras para exportar.");
      return;
    }
    try {
      const bytes = await createTablePdf("Histórico de compras — Anderson Palafoz", ["Curso", "Valor", "Data", "Status", "Sessão Stripe"], filteredPurchases.map((purchase) => [
        purchase.course.title,
        formatAmount(purchase),
        purchase.purchasedAt ? new Date(purchase.purchasedAt).toLocaleDateString("pt-BR") : "Data não verificada",
        purchase.payment?.paymentStatus || "Pagamento não verificado",
        purchase.checkoutSessionId || "não verificado",
      ]));
      downloadPdf(bytes, `historico-compras-${Date.now()}.pdf`);
      toast.success("Histórico exportado em PDF.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar o PDF.");
    }
  };

  if (loading) return <main role="status" aria-live="polite" className="flex min-h-[60vh] items-center justify-center gap-2 bg-muted/60 text-base font-semibold text-muted-foreground dark:bg-background"><Loader2 className="animate-spin text-primary" size={28} aria-hidden="true" /> Carregando suas compras…</main>;

  return <main className="mx-auto max-w-6xl space-y-8 bg-muted/60 pb-12 text-foreground dark:bg-background dark:text-foreground">
    <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 dark:border-border md:flex-row md:items-center"><div><span className="section-kicker">Compras</span><h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Minhas compras</h1><p className="text-muted-foreground dark:text-muted-foreground text-sm mt-1">Consulte pagamentos reais, recibos e acessos liberados.</p></div><div className="flex flex-wrap items-center gap-3">{activeTab === "purchases" && <><Button onClick={handleExportCSV} disabled={purchases.length === 0} title={purchases.length === 0 ? "Nada para exportar ainda" : undefined} variant="outline" size="sm" className="gap-2 font-semibold border-border disabled:opacity-50 dark:border-border"><Download size={14} aria-hidden="true" /> Exportar CSV</Button><Button onClick={() => void handleExportPDF()} disabled={purchases.length === 0} title={purchases.length === 0 ? "Nada para exportar ainda" : undefined} variant="outline" size="sm" className="gap-2 font-semibold border-border disabled:opacity-50 dark:border-border"><Printer size={14} aria-hidden="true" /> Exportar PDF</Button></>}<div className="flex max-w-full flex-wrap bg-muted dark:bg-muted p-1 rounded-lg" role="group" aria-label="Alternar entre compras e assinaturas"><button type="button" aria-pressed={activeTab === "purchases"} onClick={() => setActiveTab("purchases")} className={`min-h-11 rounded-lg px-4 py-2 text-base font-bold transition ${activeTab === "purchases" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>Minhas Compras ({purchases.length})</button><button type="button" aria-pressed={activeTab === "subscriptions"} onClick={() => setActiveTab("subscriptions")} className={`min-h-11 rounded-lg px-4 py-2 text-base font-bold transition ${activeTab === "subscriptions" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}><RefreshCw size={13} className="inline mr-1" aria-hidden="true" /> Assinaturas</button></div></div></header>

    {error && <div role="alert" className="rounded-lg border border-primary/15 bg-primary/5 p-4 font-semibold text-primary dark:text-brand-300">{error}</div>}
    {activeTab === "purchases" ? <>
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 rounded-lg border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card"><div className="relative w-full md:w-96"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" /><Input type="search" aria-label="Buscar compras por curso ou sessão" placeholder="Buscar por curso ou sessão..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 rounded-lg border-border dark:border-border" /></div><div className="flex flex-wrap items-center gap-3 w-full md:w-auto md:justify-end"><span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground dark:text-muted-foreground"><Filter size={14} aria-hidden="true" /> Ordenar por:</span><select aria-label="Ordenar compras por" value={sortBy} onChange={(e) => setSortBy(e.target.value as "date" | "amount")} className="min-h-11 rounded-lg border border-border bg-muted/60 px-3 py-2 text-base font-bold text-foreground dark:border-border dark:bg-card/60"><option value="date">Data da compra</option><option value="amount">Valor</option></select><Button variant="outline" size="sm" onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")} className="min-h-11 px-3 border-border dark:border-border font-bold gap-1"><ArrowUpDown size={14} aria-hidden="true" /> {sortOrder === "desc" ? "Decrescente" : "Crescente"}</Button></div></div>
      {filteredPurchases.length === 0 ? <div className="empty-state p-6 sm:p-10"><h2 className="text-lg font-black text-foreground">{error ? "Não foi possível confirmar suas compras" : purchases.length === 0 ? "Nenhuma compra registrada nesta conta" : "Nenhuma compra para esta busca"}</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{error ? "A consulta falhou, então esta lista pode estar incompleta. Atualize a página para tentar de novo." : purchases.length === 0 ? "Quando uma compra for confirmada, o recibo e o acesso liberado aparecem aqui." : "Tente outro curso ou sessão, ou limpe a busca para ver todas as compras."}</p>{error ? null : purchases.length === 0 ? <Link href="/cursos" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Explorar cursos</Link> : <button type="button" onClick={() => setSearchTerm("")} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar busca</button>}</div> : <div className="space-y-4">{filteredPurchases.map((item) => <div key={item.id} className="bg-white dark:bg-card rounded-lg border border-border dark:border-border p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"><div className="flex min-w-0 flex-1 items-start gap-4"><div className="w-12 h-12 rounded-lg flex shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card"><Receipt size={24} aria-hidden="true" /></div><div className="min-w-0"><span className="break-all text-xs font-mono font-bold text-muted-foreground dark:text-muted-foreground">{item.checkoutSessionId || "Sessão não verificada"}</span><h3 className="break-words font-bold text-foreground dark:text-foreground text-base">{item.course.title}</h3><div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground dark:text-muted-foreground mt-1"><span>{item.purchasedAt ? new Date(item.purchasedAt).toLocaleDateString("pt-BR") : "Data não verificada"}</span><span>•</span><span>Nível {item.course.level}</span><span>•</span><span className="text-success-600 font-bold flex items-center gap-1"><CheckCircle2 size={12} /> {paymentStatusLabel(item.payment?.paymentStatus)}</span></div></div><div className="mt-3 max-w-md"><div className="mb-1 flex justify-between text-[11px] font-bold text-muted-foreground dark:text-muted-foreground"><span>Progresso do curso</span><span>{item.progress}%</span></div><div role="progressbar" aria-label={`Progresso de ${item.course.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.max(0, item.progress))} className="h-2 overflow-hidden rounded-full bg-muted dark:bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }} /></div></div></div><div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-4 md:pt-0 border-border dark:border-border"><span className="font-extrabold text-lg text-foreground dark:text-foreground">{formatAmount(item)}</span>{item.payment?.paymentStatus === "paid" ? <Button asChild variant="outline" size="sm" className="gap-2 border-border dark:border-border font-semibold"><Link href={`/pagamento/recibo/${item.id}`}><Receipt size={14} aria-hidden="true" /> Recibo detalhado</Link></Button> : <span className="text-xs text-muted-foreground dark:text-muted-foreground">Recibo indisponível</span>}{item.payment?.receiptUrl && <Button asChild variant="ghost" size="sm" className="gap-2 font-semibold"><a href={item.payment.receiptUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir recibo hospedado pelo Stripe (nova aba)"><ExternalLink size={13} aria-hidden="true" /> Stripe</a></Button>}</div></div>)}</div>}
    </> : <div className="space-y-4">{loadingSubscriptions ? <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 rounded-lg border border-border bg-white p-12 text-base font-semibold text-muted-foreground dark:border-border dark:bg-card"><Loader2 className="animate-spin text-primary" aria-hidden="true" /> Consultando assinaturas…</div> : subscriptionsError ? <div role="alert" className="empty-state p-6 sm:p-10"><h2 className="text-lg font-black text-foreground">Não foi possível consultar suas assinaturas</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{subscriptionsError} Isso não quer dizer que não haja assinatura ativa.</p><button type="button" onClick={() => setSubscriptionsRetry((count) => count + 1)} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div> : subscriptions.length === 0 ? <div className="empty-state p-12"><RefreshCw className="mx-auto text-muted-foreground dark:text-muted-foreground" size={42} /><h2 className="mt-4 font-bold text-foreground dark:text-foreground">Nenhuma assinatura recorrente encontrada</h2><p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">As assinaturas serão exibidas aqui quando um plano recorrente estiver ativo na sua conta Stripe.</p></div> : subscriptions.map((subscription) => <div key={subscription.id} className="flex flex-col justify-between gap-4 rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 shadow-sm md:flex-row md:items-center"><div className="min-w-0"><p className="break-all font-mono text-xs text-muted-foreground dark:text-muted-foreground">{subscription.id}</p><h2 className="mt-1 font-bold text-foreground dark:text-foreground">Assinatura {subscriptionStatusLabel(subscription.status)}</h2><p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">{subscription.currentPeriodEnd ? `Período atual até ${new Date(subscription.currentPeriodEnd).toLocaleDateString("pt-BR")}` : "Período atual consultado no Stripe."}</p>{subscription.cancelAtPeriodEnd && <p className="mt-2 text-xs font-bold text-warn-700 dark:text-warn-300">Cancelamento agendado ao fim do período.</p>}</div>{!subscription.cancelAtPeriodEnd && (subscription.status === "active" ? <Button disabled={cancellingSubscription === subscription.id} onClick={() => setPendingCancelId(subscription.id)} variant="destructive" className="font-bold">{cancellingSubscription === subscription.id && <Loader2 className="mr-2 animate-spin" size={16} />} Cancelar no fim do período</Button> : <p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground">O cancelamento só está disponível enquanto a assinatura está ativa.</p>)}</div>)}</div>}
    <ConfirmDialog open={pendingCancelId !== null} title="Agendar o cancelamento ao fim do período atual?" description="A assinatura continua ativa até o fim do período pago." confirmLabel="Agendar cancelamento" busy={cancellingSubscription !== null} onConfirm={() => { const target = pendingCancelId; setPendingCancelId(null); if (target) void cancelSubscription(target); }} onCancel={() => setPendingCancelId(null)} />
  </main>;
}
