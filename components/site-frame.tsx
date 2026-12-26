"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "@/components/navbar";

export function SiteFrame({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  const pathname = usePathname();
  const isProtectedPanel = Boolean(pathname?.startsWith("/dashboard") || pathname?.startsWith("/professor") || pathname?.startsWith("/admin"));

  if (isProtectedPanel) {
    return (<><a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-white">Pular para o conteúdo</a><div id="conteudo" tabIndex={-1} className="min-h-[100dvh] min-w-0 overflow-x-clip">{children}</div></>);
  }

  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-white">Pular para o conteúdo</a>
      <Navbar />
      <main id="conteudo" tabIndex={-1} className="min-h-[100dvh] min-w-0 scroll-mt-24 overflow-x-clip pt-[calc(5rem+2px)]">{children}</main>
      {footer}
    </>
  );
}
