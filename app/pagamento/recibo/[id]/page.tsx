"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { AlertCircle, ArrowLeft, Loader2, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReceiptData {
  purchase: {
    id: number;
    courseId: number;
    amount: number | null;
    currency: string | null;
    paymentStatus: string | null;
    checkoutStatus: string | null;
    createdAt: string;
    fulfilledAt: string | null;
    stripeCheckoutSessionId: string;
    stripePaymentIntentId: string | null;
    receiptUrl: string | null;
  };
  course: { id: number; title: string; level: string } | null;
}

function formatAmount(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return "Valor confirmado pelo Stripe";
  return (amount / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: currency.toUpperCase(),
  });
}

export default function ReceiptDetailPage() {
  const params = useParams<{ id: string }>();
  const receiptId = params.id?.trim() || "";
  const [data, setData] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const loadReceipt = useCallback(async (signal?: AbortSignal) => {
    if (!receiptId) {
      setError("Identificador de recibo inválido.");
      setLoading(false);
      return;
    }

    setError(null);
    setRetrying(true);
    try {
      const response = await fetch(`/api/stripe/purchases/${encodeURIComponent(receiptId)}`, {
        cache: "no-store",
        signal,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Não foi possível carregar o recibo.");
      }
      setData(payload as ReceiptData);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setData(null);
      setError(reason instanceof Error ? reason.message : "Erro ao carregar recibo.");
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, [receiptId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadReceipt(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadReceipt]);

  const handlePrint = () => window.print();

  if (loading) {
    return (
      <div className="site-shell min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground flex flex-col items-center justify-center gap-4 p-6" role="status" aria-live="polite">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/5 text-primary dark:bg-brand-950/60 dark:text-brand-300">
          <Loader2 className="animate-spin" size={32} aria-hidden="true" />
        </div>
        <p className="text-center text-sm font-semibold">Carregando recibo oficial da transação...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="site-shell min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground flex items-center justify-center p-6">
        <div className="surface-card max-w-md w-full p-8 text-center space-y-4">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/5 text-primary dark:bg-brand-950/60 dark:text-brand-300">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <h1 className="text-xl font-black">Recibo indisponível</h1>
          <p className="text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{error || "Não foi possível carregar os dados do recibo."}</p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <Button onClick={() => void loadReceipt()} disabled={retrying} className="flex-1 bg-primary font-bold text-white hover:bg-primary/90">
              {retrying ? <Loader2 className="animate-spin" size={15} aria-hidden="true" /> : null}
              {retrying ? "Verificando..." : "Tentar novamente"}
            </Button>
            <Link href="/dashboard/compras" className="flex-1">
              <Button variant="outline" className="w-full">Voltar às compras</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const issuedAt = new Date(data.purchase.createdAt).toLocaleString("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const amount = formatAmount(data.purchase.amount, data.purchase.currency);

  return (
    <div className="site-shell min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground flex flex-col items-center justify-center p-4 py-12">
      <article className="surface-card max-w-2xl w-full p-5 sm:p-8 space-y-8 print:shadow-none print:border-none print:p-0">
        <header className="flex flex-col gap-4 border-b border-border dark:border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <Image src={BRAND_ASSETS.iconBlue} alt="Anderson Palafoz — Professor de Inglês" width={528} height={493} sizes="48px" className="h-12 w-12 object-contain" />
            <div>
              <h1 className="text-lg font-extrabold">Anderson Palafoz — Ensino de Inglês</h1>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground">Recibo de pagamento</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="inline-flex rounded-full bg-success-100 px-3 py-1 text-xs font-bold uppercase text-success-700 dark:bg-success-950/60 dark:text-success-300">Pago e verificado</span>
            <p className="mt-1 break-all text-xs text-muted-foreground dark:text-muted-foreground font-mono">Compra #{data.purchase.id}</p>
          </div>
        </header>

        <section className="space-y-4" aria-labelledby="receipt-title">
          <h2 id="receipt-title" className="text-xl font-bold">Recibo oficial da transação</h2>
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border dark:border-border bg-muted/60 dark:bg-background p-6 text-sm md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground">Data de emissão</p>
              <p className="font-bold">{issuedAt}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground dark:text-muted-foreground">Processamento</p>
              <p className="flex items-center gap-1 font-bold text-success-600"><ShieldCheck size={14} aria-hidden="true" /> Stripe Secure Gateway</p>
            </div>
          </div>
        </section>

        <div className="overflow-hidden rounded-2xl border border-border dark:border-border bg-white dark:bg-card print:overflow-visible">
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse text-left">
              <thead className="hidden sm:table-header-group print:table-header-group">
                <tr className="border-b border-border dark:border-border bg-muted dark:bg-muted text-xs font-bold uppercase text-muted-foreground dark:text-muted-foreground">
                  <th className="p-4">Item / descrição</th>
                  <th className="p-4 text-center">Nível</th>
                  <th className="p-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                <tr className="flex flex-col sm:table-row print:table-row">
                  <td className="block p-4 sm:table-cell print:table-cell">
                    <p className="font-bold">{data.course?.title || `Curso #${data.purchase.courseId}`}</p>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">Compra registrada e vinculada à conta autenticada.</p>
                  </td>
                  <td className="block p-4 pt-0 sm:table-cell sm:pt-4 sm:text-center print:table-cell print:pt-4 print:text-center">
                    <span className="rounded bg-primary/5 px-2 py-1 text-xs font-semibold text-primary dark:bg-brand-950 dark:text-brand-300">{data.course?.level || "Não informado"}</span>
                  </td>
                  <td className="block p-4 pt-0 font-extrabold sm:table-cell sm:pt-4 sm:text-right print:table-cell print:pt-4 print:text-right">{amount}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border dark:border-border bg-muted/60 dark:bg-background p-4 text-base font-extrabold">
            <span>Valor total pago</span>
            <span className="text-lg text-primary">{amount}</span>
          </div>
        </div>

        <footer className="flex flex-col gap-3 pt-4 print:hidden sm:flex-row">
          <Button onClick={handlePrint} className="h-12 flex-1 gap-2 rounded-full bg-primary font-semibold text-white shadow-md hover:bg-primary/90">
            <Printer size={18} aria-hidden="true" /> Imprimir / salvar PDF
          </Button>
          <Link href="/dashboard/compras" className="flex-1">
            <Button variant="outline" className="h-12 w-full gap-2 rounded-full font-semibold">
              <ArrowLeft size={16} aria-hidden="true" /> Voltar às compras
            </Button>
          </Link>
        </footer>
      </article>
    </div>
  );
}
