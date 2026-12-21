"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

export function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await fetch("/api/notifications?count=1", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Ignora silenciosamente
      }
    };
    void fetchUnread();
    const interval = setInterval(() => {
      if (!document.hidden) void fetchUnread();
    }, 30000); // Atualiza a cada 30s, sem gastar rede com a aba oculta
    const onVisibilityChange = () => {
      if (!document.hidden) void fetchUnread();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return (
    <Link
      href="/dashboard/notificacoes"
      aria-label={`Notificações${unreadCount > 0 ? `, ${unreadCount} não lidas` : ""}`}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border dark:border-border text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/15 hover:text-primary"
    >
      <Bell size={17} />
      {unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-primary border-2 border-white dark:border-stone-800"></span>
        </span>
      )}
    </Link>
  );
}
