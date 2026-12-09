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
    <nav aria-label="Você está aqui" className="mb-6 flex items-center space-x-2 text-sm">
      <Link href="/" className="text-primary hover:text-brand-700 hover:underline">
        Início
      </Link>

      {items.map((item, index) => (
        <div key={index} className="flex items-center space-x-2">
          <span className="text-muted-foreground" aria-hidden="true">/</span>
          {index === items.length - 1 ? (
            <span aria-current="page" className="text-muted-foreground">{item.label}</span>
          ) : (
            <Link href={item.href} className="text-primary hover:text-brand-700 hover:underline">
              {item.label}
            </Link>
          )}
        </div>
      ))}
    </nav>
  );
}
