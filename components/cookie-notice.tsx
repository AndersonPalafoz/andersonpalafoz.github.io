"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";

// Aviso honesto (B5), agora no site inteiro: a medição agregada não
// depende de aceite, então não há botão "Aceitar" prometendo escolha —
// fechar só dispensa o aviso (cookie site-cookie-consent, até 1 ano).
export function CookieNotice() {
  const cookieConsentMissing = useSyncExternalStore(
    () => () => undefined,
    () => !document.cookie.split("; ").some((item) => item.startsWith("site-cookie-consent=")),
    () => false,
  );
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const cookieVisible = cookieConsentMissing && !cookieDismissed;

  const closeCookies = () => {
    document.cookie = `site-cookie-consent=dismissed; max-age=31536000; path=/; SameSite=Lax; Secure`;
    setCookieDismissed(true);
  };

  if (!cookieVisible) return null;

  return (
    <aside aria-labelledby="cookie-consent-title" className="mx-auto w-full max-w-7xl border-b border-[#E5E7EB] bg-[#FFFFFF] dark:border-[#404040] dark:bg-[#262626]">
      <div className="flex flex-col gap-1 px-5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 lg:px-12">
        <p id="cookie-consent-title" className="min-w-0 text-base leading-6 text-[#737373] dark:text-[#A3A3A3]">
          <span className="hidden font-black text-[#333333] dark:text-foreground sm:inline">Sua privacidade importa. </span>
          Usamos cookies essenciais para o site funcionar. Visitas, cliques públicos e desempenho são medidos de forma agregada, sem cookies de publicidade — fechar este aviso só esconde o aviso.
        </p>
        <div className="flex shrink-0 items-center justify-end gap-1">
          <Link href="/politica-privacidade" className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:text-brand-300 dark:hover:bg-primary/15">Saiba mais</Link>
          <button type="button" aria-label="Fechar aviso de cookies" onClick={closeCookies} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-primary/5 hover:text-[#333333] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:hover:bg-[#262626] dark:hover:text-white" title="Fechar"><X size={16} aria-hidden="true" /></button>
          <button type="button" onClick={closeCookies} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-black text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:bg-[#B5121B]">Entendi</button>
        </div>
      </div>
    </aside>
  );
}
