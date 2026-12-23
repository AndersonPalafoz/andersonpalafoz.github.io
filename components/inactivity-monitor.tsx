'use client';

import { useEffect, useState, useCallback, useRef } from "react";
import { signOut, useSession } from "next-auth/react";
import { Clock, ShieldAlert } from "lucide-react";
import { useModalA11y } from "@/components/use-modal-a11y";

const DEFAULT_INACTIVITY_MINUTES = 20;
const WARNING_BEFORE_MS = 60 * 1000; // Aviso 1 minuto antes

export function InactivityMonitor() {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const { status } = useSession();
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const getLimitMinutes = () => {
    if (typeof window === "undefined") return DEFAULT_INACTIVITY_MINUTES;
    const stored = localStorage.getItem("ap_inactivity_minutes");
    const parsed = stored ? Number.parseInt(stored, 10) : DEFAULT_INACTIVITY_MINUTES;
    return [10, 20, 30, 45, 60].includes(parsed) ? parsed : DEFAULT_INACTIVITY_MINUTES;
  };

  const triggerLogout = useCallback(() => {
    signOut({ callbackUrl: "/login?reason=inactivity" });
  }, []);

  const resetTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    setShowWarning(false);
    setSecondsRemaining(60);

    if (status !== "authenticated") return;
    const limitMs = getLimitMinutes() * 60 * 1000;
    const warningDelay = Math.max(1000, limitMs - WARNING_BEFORE_MS);

    // Configurar temporizador de aviso
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      let remaining = 60;
      setSecondsRemaining(remaining);
      
      countdownIntervalRef.current = setInterval(() => {
        remaining -= 1;
        setSecondsRemaining(remaining);
        if (remaining <= 0) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          triggerLogout();
        }
      }, 1000);
    }, warningDelay);

    // Configurar temporizador final de logout
    timerRef.current = setTimeout(() => {
      triggerLogout();
    }, limitMs);
    }, [status, triggerLogout]);

  useEffect(() => {
    if (status !== "authenticated") return;

    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];

    const handleUserActivity = () => {
      if (!showWarning) {
        resetTimers();
      }
    };

    const handlePreferenceChange = () => resetTimers();
    events.forEach(eventName => {
      window.addEventListener(eventName, handleUserActivity);
    });
    window.addEventListener("storage", handlePreferenceChange);
    window.addEventListener("ap:inactivity-changed", handlePreferenceChange);
    const initialTimer = window.setTimeout(resetTimers, 0);

    return () => {
      window.clearTimeout(initialTimer);
      events.forEach(eventName => {
        window.removeEventListener(eventName, handleUserActivity);
      });
      window.removeEventListener("storage", handlePreferenceChange);
      window.removeEventListener("ap:inactivity-changed", handlePreferenceChange);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [resetTimers, showWarning, status]);

  const panelRef = useModalA11y(status === "authenticated" && showWarning, resetTimers);

  if (status !== "authenticated" || !showWarning) return null;

  return (
    <div className="modal-overlay animate-fade-in" role="presentation">
      <div ref={panelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="inactivity-title" aria-describedby="inactivity-description" className="modal-panel outline-none bg-white dark:bg-card border-2 border-warn-500 rounded-lg p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-center">
        <div className="w-16 h-16 rounded-2xl bg-warn-100 text-warn-600 dark:bg-warn-950/60 dark:text-warn-400 mx-auto flex items-center justify-center animate-pulse">
          <ShieldAlert size={32} aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h3 id="inactivity-title" className="text-xl font-black text-foreground dark:text-foreground">Inatividade Detectada</h3>
          <p id="inactivity-description" className="text-base text-muted-foreground dark:text-muted-foreground leading-relaxed">
            Para proteger sua conta, você será desconectado automaticamente por inatividade em:
          </p>
        </div>

        <div className="text-4xl font-black text-primary flex items-center justify-center gap-2" role="timer" aria-label={`Desconexão automática em ${secondsRemaining} segundos`}>
          <Clock size={32} aria-hidden="true" />
          <span aria-hidden="true">{secondsRemaining}s</span>
        </div>

        <button
          type="button"
          onClick={resetTimers}
          className="min-h-12 w-full bg-[#B5121B] hover:bg-[#8F0E15] text-white font-bold py-3.5 rounded-lg text-base transition shadow-[3px_3px_0_rgba(11,31,58,0.22)]"
        >
          Continuar Conectado
        </button>
      </div>
    </div>
  );
}
