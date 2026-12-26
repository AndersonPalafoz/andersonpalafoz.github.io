"use client";

import { useEffect, useState } from "react";
import { Contrast, Laptop, Moon, Sun } from "lucide-react";

type ThemeMode = "light" | "dark" | "system" | "contrast";
const MODES: Array<{ value: ThemeMode; label: string; Icon: typeof Sun }> = [
  { value: "system", label: "Automático", Icon: Laptop },
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  { value: "contrast", label: "Alto contraste", Icon: Contrast },
];

function applyTheme(mode: ThemeMode) {
  localStorage.setItem("themeMode", mode);
  const root = document.documentElement;
  root.classList.remove("dark", "high-contrast");
  if (mode === "contrast") root.classList.add("high-contrast", "dark");
  else if (mode === "dark") root.classList.add("dark");
  else if (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches) root.classList.add("dark");
}

/** Seletor de tema da área logada: mesmo armazenamento/classes da navbar pública. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<ThemeMode>("system");
  useEffect(() => {
    const stored = localStorage.getItem("themeMode") as ThemeMode | null;
    if (stored && MODES.some((item) => item.value === stored)) setMode(stored);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => { if (localStorage.getItem("themeMode") === "system") applyTheme("system"); };
    media.addEventListener?.("change", onSystemChange);
    return () => media.removeEventListener?.("change", onSystemChange);
  }, []);
  const current = MODES.find((item) => item.value === mode) ?? MODES[0];
  const Icon = current.Icon;
  return (
    <label className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-base font-bold text-foreground">
      <Icon size={18} aria-hidden="true" className="shrink-0 text-primary dark:text-brand-300" />
      <span className={compact ? "sr-only" : "hidden xl:inline"}>Tema</span>
      <select aria-label="Tema visual" value={mode} onChange={(event) => { const next = event.target.value as ThemeMode; setMode(next); applyTheme(next); }} className={`min-h-11 ${compact ? "max-w-[7.25rem]" : "max-w-[9.5rem]"}` + " bg-transparent text-base font-bold text-foreground outline-none">
        {MODES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>
  );
}
