import Link from "next/link";

interface BreadcrumbItem {
  label: string;
  href: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="Você está aqui" className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
      <Link href="/" className="inline-flex min-h-11 shrink-0 items-center text-primary hover:text-brand-700 hover:underline">
        Início
      </Link>

      {items.map((item, index) => (
        <div key={index} className="flex min-w-0 items-center gap-x-2">
          <span className="shrink-0 text-muted-foreground" aria-hidden="true">/</span>
          {index === items.length - 1 ? (
            <span aria-current="page" className="min-w-0 truncate text-muted-foreground" title={item.label}>{item.label}</span>
          ) : (
            <Link href={item.href} className="inline-flex min-h-11 shrink-0 items-center text-primary hover:text-brand-700 hover:underline">
              {item.label}
            </Link>
          )}
        </div>
      ))}
    </nav>
  );
}
