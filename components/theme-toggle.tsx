"use client";

import { useSyncExternalStore } from "react";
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
  window.dispatchEvent(new Event("theme-mode-change"));
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystemChange = () => {
    if (localStorage.getItem("themeMode") === "system") applyTheme("system");
    onChange();
  };
  window.addEventListener("storage", onChange);
  window.addEventListener("theme-mode-change", onChange);
  media.addEventListener?.("change", onSystemChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("theme-mode-change", onChange);
    media.removeEventListener?.("change", onSystemChange);
  };
}

function getSnapshot(): ThemeMode {
  const stored = localStorage.getItem("themeMode") as ThemeMode | null;
  return stored && MODES.some((item) => item.value === stored) ? stored : "system";
}

function getServerSnapshot(): ThemeMode {
  return "system";
}

/** Seletor de tema da área logada: mesmo armazenamento/classes da navbar pública. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const current = MODES.find((item) => item.value === mode) ?? MODES[0];
  const Icon = current.Icon;
  return (
    <label className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-base font-bold text-foreground">
      <Icon size={18} aria-hidden="true" className="shrink-0 text-primary dark:text-brand-300" />
      <span className={compact ? "sr-only" : "hidden xl:inline"}>Tema</span>
      <select aria-label="Tema visual" value={mode} onChange={(event) => applyTheme(event.target.value as ThemeMode)} className={`min-h-11 bg-transparent text-base font-bold text-foreground outline-none ${compact ? "max-w-[7.25rem]" : "max-w-[9.5rem]"}`}>
        {MODES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>
  );
}
