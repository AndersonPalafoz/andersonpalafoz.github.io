"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { track } from "@vercel/analytics";
import { buildWhatsAppUrl } from "@/lib/contact";

// Botão flutuante de WhatsApp em todas as páginas públicas, com uma mensagem
// pré-preenchida diferente por página — padrão usado por CCAA, CNA e Wizard e
// recomendado para o Brasil: o professor já sabe de onde veio o contato.
const MESSAGES_BY_PAGE: Array<{ match: (path: string) => boolean; message: string }> = [
  {
    match: (path) => path === "/cursos",
    message:
      "Olá, Anderson!\n\nEstou vendo seus cursos no site e gostaria de agendar uma aula experimental gratuita de 20 minutos.",
  },
  {
    match: (path) => path === "/materiais",
    message:
      "Olá, Anderson!\n\nVi seus materiais gratuitos no site e gostaria de saber mais sobre suas aulas de inglês.",
  },
  {
    match: (path) => path === "/teste-de-nivel",
    message:
      "Olá, Anderson!\n\nFiz o teste de nível no seu site e gostaria de agendar uma aula experimental gratuita de 20 minutos.",
  },
  {
    match: (path) => path === "/contato",
    message: "Olá, Anderson!\n\nGostaria de conversar sobre aulas de inglês.",
  },
  {
    match: (path) => path.startsWith("/blog"),
    message:
      "Olá, Anderson!\n\nLi um artigo no seu blog e gostaria de saber mais sobre suas aulas de inglês.",
  },
];

const DEFAULT_MESSAGE =
  "Olá, Anderson!\n\nVim pelo seu site e gostaria de saber mais sobre suas aulas de inglês.";

export function WhatsAppFloat() {
  const pathname = usePathname() ?? "/";
  const entry = MESSAGES_BY_PAGE.find(({ match }) => match(pathname));
  const href = buildWhatsAppUrl(entry?.message ?? DEFAULT_MESSAGE);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com Anderson no WhatsApp"
      title="Falar com Anderson no WhatsApp"
      onClick={() => track("whatsapp_click", { method: "whatsapp", page: pathname })}
      className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#D62828] text-white shadow-[0_8px_24px_rgba(214,40,40,0.45)] transition hover:-translate-y-0.5 hover:bg-[#A81E1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D62828] focus-visible:ring-offset-2"
    >
      <MessageCircle size={28} aria-hidden="true" />
    </a>
  );
}
