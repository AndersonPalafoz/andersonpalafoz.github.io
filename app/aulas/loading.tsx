export default function AulasLoading() {
  return (
    <main className="site-shell px-4 py-10 sm:px-6 lg:px-8" aria-busy="true" aria-label="Carregando cursos">
      <div className="page-container space-y-8">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <div className="mx-auto h-4 w-28 animate-pulse rounded-full bg-muted" />
          <div className="mx-auto h-12 w-4/5 animate-pulse rounded-2xl bg-muted" />
          <div className="mx-auto h-5 w-3/5 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="surface-card h-28 animate-pulse" />
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="surface-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <div className="h-28 w-full shrink-0 animate-pulse rounded-2xl bg-muted sm:h-24 sm:w-40" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="h-4 w-24 animate-pulse rounded-full bg-muted" />
                <div className="h-6 w-4/5 animate-pulse rounded-xl bg-muted" />
                <div className="h-4 w-full animate-pulse rounded-full bg-muted" />
              </div>
              <div className="h-11 w-full shrink-0 animate-pulse rounded-xl bg-muted sm:w-32" />
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground">Carregando cursos disponíveis…</p>
      </div>
    </main>
  );
}
