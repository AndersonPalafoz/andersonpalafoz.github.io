export default function BlogLoading() {
  return (
    <div className="px-4 py-12 md:px-8 lg:px-16" aria-busy="true" aria-label="Carregando artigos">
      <div className="mx-auto max-w-7xl space-y-10">
        <header className="space-y-5">
          <div className="h-10 border-y-4 border-double border-[#0B1F3A]/40 dark:border-white/40" />
          <div className="h-16 w-4/5 max-w-3xl animate-pulse bg-[#0B1F3A]/15 dark:bg-white/15" />
          <div className="h-6 w-3/5 max-w-2xl animate-pulse bg-muted" />
        </header>
        <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <article
              key={index}
              className="animate-pulse overflow-hidden border-2 border-[#0B1F3A]/50 bg-white dark:border-white/35 dark:bg-card"
            >
              <div className="aspect-[16/10] bg-[#0B1F3A]/85" />
              <div className="space-y-4 p-6">
                <div className="h-4 w-24 bg-[#B5121B]/40" />
                <div className="h-8 w-4/5 bg-muted" />
                <div className="h-4 w-full bg-muted" />
                <div className="h-4 w-3/4 bg-muted" />
              </div>
            </article>
          ))}
        </div>
        <p className="text-base font-bold text-muted-foreground">Carregando artigos publicados…</p>
      </div>
    </div>
  );
}
