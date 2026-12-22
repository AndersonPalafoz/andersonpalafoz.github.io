"use client";

import type { ReactNode } from "react";
import { track } from "@vercel/analytics";

/** Link de WhatsApp com medição do funil — só placement/action, nenhum dado pessoal. */
export function TrackedWhatsAppLink({
  href,
  placement,
  action = "whatsapp",
  className,
  ariaLabel,
  children,
}: {
  href: string;
  placement: string;
  action?: string;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={ariaLabel}
      className={className}
      onClick={() => track("whatsapp_click", { placement, action })}
    >
      {children}
    </a>
  );
}
