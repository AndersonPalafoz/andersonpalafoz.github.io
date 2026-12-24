"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface ProfileTab { id: string; label: string; panel: ReactNode }

export function ProfileTabs({ tabs }: { tabs: ProfileTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const fromHash = () => {
      const raw = window.location.hash.replace("#", "");
      const id = raw === "medals-title" ? "conquistas" : raw;
      if (tabs.some((tab) => tab.id === id)) setActive(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  const select = (id: string, focus = false) => {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
    if (focus) refs.current[tabs.findIndex((tab) => tab.id === id)]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next !== null) { event.preventDefault(); select(tabs[next].id, true); }
  };

  return (
    <div className="min-w-0">
      <div role="tablist" aria-label="Seções do perfil" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {tabs.map((tab, index) => (
          <button key={tab.id} ref={(node) => { refs.current[index] = node; }} type="button" role="tab" id={`tab-${tab.id}`}
            aria-selected={active === tab.id} aria-controls={`panel-${tab.id}`} tabIndex={active === tab.id ? 0 : -1}
            onClick={() => select(tab.id)} onKeyDown={(event) => onKeyDown(event, index)}
            className={`min-h-11 shrink-0 rounded-full px-5 text-base font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] ${active === tab.id ? "bg-[#0B1F3A] text-white" : "border border-border bg-card text-foreground hover:border-[#B5121B]/50 hover:text-[#B5121B]"}`}>
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <section key={tab.id} role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} hidden={active !== tab.id} className="min-w-0 pt-4">
          {active === tab.id ? tab.panel : null}
        </section>
      ))}
    </div>
  );
}
