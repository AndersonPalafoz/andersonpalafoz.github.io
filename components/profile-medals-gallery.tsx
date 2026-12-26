"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, CheckCircle2, Lock, Trophy } from "lucide-react";
import { medalCategoryLabel, medalTierLabel } from "@/lib/medal-pilot-catalog";
import { MedalIcon } from "@/components/medal-icon";

interface Medal {
  id: number;
  code: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  requirement: string;
  awardedAt: string | null;
  grantType: "automatic" | "manual" | null;
  notes: string | null;
  unlocked: boolean;
  tier?: string | null;
  progress: { current: number; target: number; unit: string; label: string } | null;
}

function progressRatio(medal: Medal): number {
  if (!medal.progress || medal.progress.target <= 0) return 0;
  return medal.progress.current / medal.progress.target;
}

const TIER_STYLES: Record<string, string> = {
  bronze: "border-amber-700/40 bg-amber-700/10 text-amber-800 dark:text-amber-300",
  prata: "border-slate-400/50 bg-slate-400/10 text-slate-700 dark:text-slate-300",
  ouro: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

export function ProfileMedalsGallery() {
  const [medals, setMedals] = useState<Medal[]>([]);
  const [gamification, setGamification] = useState<{ points: number; level: string; streakDays: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [traditionalMode, setTraditionalMode] = useState(false);
  const [category, setCategory] = useState("all");
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [showLocked, setShowLocked] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [newlyAwarded, setNewlyAwarded] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setTraditionalMode(window.localStorage.getItem("ap_traditional_mode") === "true");
      void (async () => {
        try {
          const response = await fetch("/api/user/medals", { cache: "no-store", signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as medalhas.");
          if (!controller.signal.aborted) { setMedals(payload.medals || []); setNewlyAwarded(payload.newlyAwarded || []); }
          const gamificationResponse = await fetch("/api/gamification", { cache: "no-store", signal: controller.signal });
          if (gamificationResponse.ok && !controller.signal.aborted) {
            const gamificationPayload = await gamificationResponse.json();
            setGamification({ points: gamificationPayload.points ?? 0, level: gamificationPayload.level ?? "Explorador", streakDays: gamificationPayload.streakDays ?? 0 });
          }
        } catch {
          if (!controller.signal.aborted) setError(true);
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [reloadCount]);

  const unlockedCount = medals.filter((medal) => medal.unlocked).length;
  const categories = useMemo(() => Array.from(new Set(medals.map((medal) => medal.category))).sort((a, b) => a.localeCompare(b, "pt-BR")), [medals]);
  const filteredMedals = useMemo(() => medals
    .filter((medal) => (category === "all" || medal.category === category) && (!onlyUnlocked || medal.unlocked))
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked)
      || progressRatio(b) - progressRatio(a)
      || a.title.localeCompare(b.title, "pt-BR")), [category, medals, onlyUnlocked]);
  const lockedCount = filteredMedals.filter((medal) => !medal.unlocked).length;
  const nextMedal = medals
    .filter((medal) => !medal.unlocked && medal.progress && progressRatio(medal) > 0)
    .sort((a, b) => progressRatio(b) - progressRatio(a))[0] ?? null;
  const newMedalTitles = medals.filter((medal) => newlyAwarded.includes(medal.code)).map((medal) => medal.title);
  const visibleMedals = showLocked || onlyUnlocked ? filteredMedals : filteredMedals.filter((medal) => medal.unlocked);

  if (traditionalMode) {
    return <div className="surface-card space-y-3 p-6 sm:p-8"><span className="eyebrow">Modo Tradicional Ativo</span><h3 className="text-xl font-black text-foreground">Registro acadêmico oficial</h3><p className="text-base leading-5 text-muted-foreground">A galeria de conquistas está ocultada pela preferência do modo tradicional.</p></div>;
  }

  if (loading) return <div role="status" aria-live="polite" aria-busy="true" className="surface-card grid gap-3 p-6 sm:grid-cols-2 sm:p-8"><p className="sr-only">Carregando medalhas…</p><div className="h-28 animate-pulse rounded-lg bg-muted/60" /><div className="h-28 animate-pulse rounded-lg bg-muted/60" /></div>;
  if (error) return <div role="alert" className="surface-card space-y-3 p-6 text-center sm:p-8"><h3 className="text-base font-black text-foreground">Não foi possível consultar o catálogo de medalhas</h3><p className="text-base leading-6 text-muted-foreground">Isso não quer dizer que você não tenha medalhas conquistadas.</p><button type="button" onClick={() => { setLoading(true); setError(false); setReloadCount((count) => count + 1); }} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>;

  return (
    <section className="surface-card space-y-6 p-6 sm:p-8" aria-labelledby="medals-title">
      <div className="flex flex-col gap-3 border-b border-border/70 pb-5 sm:flex-row sm:items-start sm:justify-between"><div><span className="eyebrow inline-flex items-center gap-1.5 text-primary"><Trophy size={15} /> Reconhecimentos de aprendizagem</span><h2 id="medals-title" className="mt-1 text-xl font-black text-foreground">Medalhas e emblemas</h2><p className="mt-1 text-base text-muted-foreground">Cada medalha explica o critério pedagógico e o estado é baseado somente em registros da sua conta.</p></div><div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-2 text-base font-black text-primary dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200"><Award className="mr-1 inline" size={15} /> {unlockedCount} de {medals.length} conquistadas</div></div>

      {newMedalTitles.length > 0 && <p role="status" className="rounded-2xl border border-success-200 bg-success-50 px-4 py-3 text-base font-bold leading-7 text-success-800 dark:border-success-900/60 dark:bg-success-950/30 dark:text-success-200">Nova{newMedalTitles.length === 1 ? "" : "s"} medalha{newMedalTitles.length === 1 ? "" : "s"} conquistada{newMedalTitles.length === 1 ? "" : "s"}: {newMedalTitles.join(", ")}.</p>}

      {nextMedal?.progress && <div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 dark:border-primary/30 dark:bg-brand-950/30"><p className="flex items-center gap-2 text-base font-black text-foreground"><MedalIcon code={nextMedal.code} category={nextMedal.category} tier={nextMedal.tier} fallbackGlyph={nextMedal.icon} unlocked={false} size={30} /> Próxima medalha: {nextMedal.title}</p><p className="mt-1 text-base text-muted-foreground">Você já fez {nextMedal.progress.label} ({Math.round(progressRatio(nextMedal) * 100)}%). Falta pouco.</p><div role="progressbar" aria-label={`Progresso: ${nextMedal.progress.label}`} aria-valuemin={0} aria-valuemax={nextMedal.progress.target} aria-valuenow={nextMedal.progress.current} className="mt-2 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(progressRatio(nextMedal) * 100)}%` }} /></div></div>}

      {gamification && <p className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-base leading-7 text-foreground"><strong>{gamification.points} pontos</strong> · faixa de constância <strong>{gamification.level}</strong> · sequência atual de <strong>{gamification.streakDays} dia{gamification.streakDays === 1 ? "" : "s"}</strong>. Pontos medem constância e participação, não são o seu nível de inglês.</p>}

      {medals.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><Trophy className="mx-auto text-muted-foreground" size={26} /><p className="mt-3 text-base font-bold text-foreground">Nenhuma medalha foi cadastrada no catálogo.</p><p className="mt-1 text-base text-muted-foreground">A galeria não cria medalhas automaticamente.</p></div> : <><div className="flex flex-wrap gap-2" aria-label="Filtros da galeria de medalhas"><button type="button" onClick={() => setCategory("all")} aria-pressed={category === "all"} className={`min-h-11 rounded-full px-4 text-base font-bold transition ${category === "all" ? "bg-primary text-white" : "border border-border bg-background text-muted-foreground hover:border-primary/25 hover:text-primary"}`}>Todas</button>{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`min-h-11 rounded-full px-4 text-base font-bold transition ${category === item ? "bg-primary text-white" : "border border-border bg-background text-muted-foreground hover:border-primary/25 hover:text-primary"}`}>{medalCategoryLabel(item)}</button>)}<button type="button" onClick={() => setOnlyUnlocked((current) => !current)} aria-pressed={onlyUnlocked} className={`min-h-11 rounded-full px-4 text-base font-bold transition ${onlyUnlocked ? "bg-success-600 text-white" : "border border-border bg-background text-muted-foreground hover:border-success-200 hover:text-success-700"}`}><CheckCircle2 className="mr-1 inline" size={14} /> Conquistadas</button></div>{visibleMedals.length === 0 && filteredMedals.length > 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><p className="text-base font-bold text-foreground">Você ainda não conquistou medalhas nesta categoria.</p><p className="mt-1 text-base text-muted-foreground">Veja as bloqueadas para saber o próximo critério.</p></div> : filteredMedals.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center text-base text-muted-foreground">Nenhuma medalha corresponde aos filtros selecionados.</div> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{visibleMedals.map((medal) => <article key={medal.code} className={`flex flex-col justify-between gap-4 rounded-lg border p-5 transition-shadow hover:shadow-sm ${medal.unlocked ? "border-border bg-card dark:border-border" : "border-border/70 bg-muted/30"}`}><div className="flex items-start justify-between gap-3"><MedalIcon code={medal.code} category={medal.category} tier={medal.tier} fallbackGlyph={medal.icon} unlocked={medal.unlocked} size={72} className="shrink-0 drop-shadow-sm" title={`Medalha ${medal.title}${medalTierLabel(medal.tier) ? `, nível ${medalTierLabel(medal.tier)}` : ""}${medal.unlocked ? ", conquistada" : ", bloqueada"}`} />{medal.unlocked ? <span className="rounded-full bg-success-50 px-2.5 py-1 text-base font-bold text-success-700 dark:bg-success-950/40 dark:text-success-300">Conquistada</span> : <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-base font-bold text-muted-foreground"><Lock size={12} /> Bloqueada</span>}</div><div><span className="inline-flex flex-wrap items-center gap-2"><span className="text-base font-black text-primary dark:text-brand-300">{medalCategoryLabel(medal.category)}</span>{medalTierLabel(medal.tier) && <span className={`rounded-full border px-2.5 py-0.5 text-base font-bold ${TIER_STYLES[medal.tier ?? ""] ?? ""}`}>{medalTierLabel(medal.tier)}</span>}</span><h3 className="mt-1 break-words text-base font-black text-foreground">{medal.title}</h3><p className="mt-1 break-words text-base leading-5 text-muted-foreground">{medal.description}</p><p className="mt-3 break-words text-base font-semibold text-muted-foreground">Critério: {medal.requirement}</p>{medal.unlocked && medal.grantType === "manual" && medal.notes && <p className="mt-3 rounded-xl border border-warn-200 bg-warn-50/70 px-3 py-2 text-base leading-5 text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/20 dark:text-warn-100"><span className="font-black">Registro do professor: </span>{medal.notes}</p>}</div>{!medal.unlocked && medal.progress && <div><p className="text-base font-bold text-foreground">{medal.progress.label} · {Math.round(progressRatio(medal) * 100)}%</p><div role="progressbar" aria-label={`Progresso: ${medal.progress.label}`} aria-valuemin={0} aria-valuemax={medal.progress.target} aria-valuenow={medal.progress.current} className="mt-2 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${medal.progress.target > 0 ? Math.min(100, Math.max(0, Math.round((medal.progress.current / medal.progress.target) * 100))) : 0}%` }} /></div></div>}{medal.awardedAt && <p className="border-t border-border pt-3 text-base font-bold text-muted-foreground">{medal.grantType === "automatic" ? "Conquista automática registrada" : "Reconhecimento do professor"} em {new Date(medal.awardedAt).toLocaleDateString("pt-BR")}</p>}</article>)}</div>}{!onlyUnlocked && lockedCount > 0 && <button type="button" onClick={() => setShowLocked((current) => !current)} aria-expanded={showLocked} className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-background px-5 text-base font-bold text-foreground transition hover:border-primary/25 hover:text-primary">{showLocked ? "Ocultar medalhas bloqueadas" : `Mostrar ${lockedCount} medalha${lockedCount === 1 ? "" : "s"} bloqueada${lockedCount === 1 ? "" : "s"} e seu progresso`}</button>}</>}
    </section>
  );
}
