"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

// Aviso honesto: a medição agregada não depende de aceite, então não há
// botão "Aceitar" prometendo escolha — fechar só dispensa o aviso
// (cookie site-cookie-consent, até 1 ano). Fixo embaixo, curto e sem
// cobrir o cabeçalho nem o conteúdo principal.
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
    <aside
      aria-labelledby="cookie-consent-title"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto w-auto max-w-3xl rounded-lg border border-border bg-card p-4 text-card-foreground shadow-2xl sm:inset-x-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p id="cookie-consent-title" className="min-w-0 text-base leading-6 text-muted-foreground">
          <strong className="font-black text-foreground">Cookies essenciais.</strong>{" "}
          Medição agregada, sem publicidade — fechar este aviso só esconde o aviso.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/politica-privacidade"
            className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:text-brand-300 dark:hover:bg-primary/15"
          >
            Privacidade
          </Link>
          <button
            type="button"
            onClick={closeCookies}
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-black text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:bg-[#B5121B]"
          >
            Entendi
          </button>
        </div>
      </div>
    </aside>
  );
}
