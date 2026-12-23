import { Loader2 } from "lucide-react";

export default function ExternalClassesLoading() {
  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-10" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center gap-3 border-b border-border pb-6 dark:border-border">
          <div className="h-10 w-10 animate-pulse rounded-lg bg-muted dark:bg-muted" />
          <div className="space-y-2">
            <div className="h-6 w-56 max-w-[70vw] animate-pulse rounded-lg bg-muted dark:bg-muted sm:w-72" />
            <div className="h-3 w-96 max-w-[80vw] animate-pulse rounded bg-muted dark:bg-muted" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6">
            <div className="h-72 animate-pulse rounded-lg bg-white shadow-sm dark:bg-card" />
            <div className="h-80 animate-pulse rounded-lg bg-white shadow-sm dark:bg-card" />
          </div>
          <div className="flex min-h-96 flex-col items-center justify-center gap-3 rounded-lg bg-white shadow-sm dark:bg-card">
            <Loader2 size={24} className="animate-spin text-primary" aria-hidden="true" />
            <p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground">Carregando turmas e dados acadêmicos reais...</p>
          </div>
        </div>
      </div>
    </main>
  );
}
