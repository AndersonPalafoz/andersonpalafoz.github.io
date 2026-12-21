"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isProtectedPanel = Boolean(pathname?.startsWith("/dashboard") || pathname?.startsWith("/professor") || pathname?.startsWith("/admin"));

  if (isProtectedPanel) {
    return (<><a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-white">Pular para o conteúdo</a><main id="conteudo" tabIndex={-1} className="min-h-[100dvh] min-w-0 overflow-x-clip">{children}</main></>);
  }

  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-white">Pular para o conteúdo</a>
      <Navbar />
      <main id="conteudo" tabIndex={-1} className="min-h-[100dvh] min-w-0 scroll-mt-20 overflow-x-clip pt-[4.75rem]">{children}</main>
      <Footer />
    </>
  );
}
