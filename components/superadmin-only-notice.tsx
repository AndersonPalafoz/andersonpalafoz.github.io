"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";

/**
 * Aviso para páginas exclusivas do superadministrador (cupons, auditoria,
 * atividades, matrículas e liberação de acesso). Admin comum que chega por
 * URL direta vê a explicação em vez de erro 403 ou redirecionamento mudo.
 * A barreira real continua no servidor (requireSuperAdmin nas APIs).
 */
export function SuperadminOnlyNotice({ area }: { area: string }) {
  return (
    <div className="site-shell flex min-h-[60vh] items-center justify-center px-4 py-16">
      <section
        role="alert"
        className="w-full max-w-xl rounded-lg border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-foreground">Área exclusiva do superadministrador</h1>
            <p className="mt-2 text-base leading-relaxed text-muted-foreground">
              {area} só pode ser acessada pela conta do superadministrador. Administradores
              continuam com acesso às pessoas, cursos, turmas, materiais, blog, certificados,
              relatórios e demais operações acadêmicas do painel.
            </p>
            <Link
              href="/admin"
              className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-bold text-white transition hover:bg-primary/90"
            >
              Voltar ao painel administrativo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
