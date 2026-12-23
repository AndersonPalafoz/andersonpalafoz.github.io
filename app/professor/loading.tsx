import { Skeleton } from "@/app/components/ui/skeleton";

export default function ProfessorLoading() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 py-8 dark:bg-background sm:px-6 lg:px-8" aria-busy="true">
      <p className="sr-only" role="status">Carregando painel do professor…</p>
      <div className="page-container space-y-8">
        <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-6 sm:p-8 rounded-lg border border-border/70 space-y-4">
          <Skeleton className="h-6 w-48 rounded-lg" />
          <Skeleton className="h-10 w-56 max-w-full rounded-lg sm:w-72" />
          <Skeleton className="h-4 w-full max-w-xl rounded-lg" />
          <div className="flex flex-wrap gap-3 pt-4">
            <Skeleton className="h-11 w-36 rounded-lg" />
            <Skeleton className="h-11 w-36 rounded-lg" />
            <Skeleton className="h-11 w-36 rounded-lg" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-5 space-y-3">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-lg" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-6 sm:p-8 space-y-4">
            <Skeleton className="h-6 w-40 rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
          <div className="rounded-lg border border-border bg-white shadow-sm dark:border-border dark:bg-card p-6 sm:p-8 space-y-4">
            <Skeleton className="h-6 w-40 rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
