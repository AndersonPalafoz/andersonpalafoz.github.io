"use client";

import { useEffect, useState } from "react";
import { ImageIcon, Loader2, Sparkles, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Fase 6: frase do dia + quiz cultural gratuitos (cache/fallback no
 * servidor, crédito e licença visíveis) e imagens Wikimedia sob demanda
 * (lazy: só busca ao tocar, para não pesar a primeira visita no A14).
 */
type Sentence = { english: string; portuguese: string | null; source: string; license: string; author?: string; sourceUrl?: string; licenseUrl?: string; pronunciation?: string; exampleEn?: string; examplePt?: string; focus?: string };
type Quiz = { question: string; options: string[]; correctIndex: number; category: string; source: string; license: string; sourceUrl?: string; licenseUrl?: string; explanation?: string };
type LicensedImage = { title: string; imageUrl: string; descriptionUrl: string; license: string; author: string | null };

export function FreeEnrichmentCard({ imageTerm }: { imageTerm?: string }) {
  const [sentence, setSentence] = useState<Sentence | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [images, setImages] = useState<LicensedImage[] | null>(null);
  const [loadingImages, setLoadingImages] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/free-enrichment?kind=daily").then((res) => (res.ok ? res.json() : null)).catch(() => null),
      fetch("/api/free-enrichment?kind=quiz").then((res) => (res.ok ? res.json() : null)).catch(() => null),
    ]).then(([daily, quizJson]) => {
      if (cancelled) return;
      setSentence(daily?.sentence ?? null);
      setQuiz(quizJson?.quiz ?? null);
    });
    return () => { cancelled = true; };
  }, []);

  const loadImages = async () => {
    if (!imageTerm) return;
    setLoadingImages(true);
    try {
      const res = await fetch(`/api/free-enrichment?kind=images&term=${encodeURIComponent(imageTerm)}`);
      const json = res.ok ? await res.json() : null;
      setImages(json?.images ?? []);
    } catch {
      setImages([]);
    } finally {
      setLoadingImages(false);
    }
  };

  const speak = (text: string) => {
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.85;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch { /* sem áudio neste aparelho: pronúncia escrita continua visível */ }
  };

  if (!sentence && !quiz) return null;

  return (
    <section aria-labelledby="free-enrichment-title" className="surface-card space-y-5 rounded-lg p-5 sm:p-6">
      <h2 id="free-enrichment-title" className="flex items-center gap-2 text-lg font-black text-foreground">
        <Sparkles size={20} aria-hidden /> Inglês de hoje
      </h2>
      {sentence && (
        <div>
          <p className="text-base font-bold uppercase tracking-wide text-muted-foreground">Frase do dia</p>
          <p lang="en" className="mt-1 text-xl font-black leading-snug text-foreground">{sentence.english}</p>
          {sentence.portuguese && <p className="mt-1 text-base text-muted-foreground">{sentence.portuguese}</p>}
          {sentence.pronunciation && <p className="mt-1 text-base text-muted-foreground">Pronúncia: {sentence.pronunciation}</p>}
          <button type="button" onClick={() => speak(sentence.english)} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-border px-4 py-2 text-base font-bold text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
            <Volume2 size={18} aria-hidden /> Ouvir a frase
          </button>
          {sentence.exampleEn && (
            <p className="mt-2 text-base leading-7 text-foreground">
              <span lang="en">“{sentence.exampleEn}”</span>
              {sentence.examplePt && <span className="block text-muted-foreground">{sentence.examplePt}</span>}
            </p>
          )}
          {sentence.focus && <p className="mt-1 text-base font-semibold text-foreground">Para usar: {sentence.focus}</p>}
          <p className="mt-1 text-base text-muted-foreground">Fonte: {sentence.source} · {sentence.license}</p>
        </div>
      )}
      {quiz && (
        <div>
          <p className="text-base font-bold uppercase tracking-wide text-muted-foreground">Quiz de inglês · {quiz.category}</p>
          <p lang="en" className="mt-1 text-base font-bold leading-7 text-foreground">{quiz.question}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Opções do quiz">
            {quiz.options.map((option, index) => {
              const isPicked = picked === index;
              const isCorrect = index === quiz.correctIndex;
              return (
                <button
                  key={option}
                  type="button"
                  lang="en"
                  onClick={() => setPicked(index)}
                  aria-pressed={isPicked}
                  className={`min-h-11 rounded-lg border-2 px-4 py-2 text-left text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] ${
                    picked !== null && isCorrect
                      ? "border-success-600 bg-success-50 text-success-800 dark:bg-success-950/40 dark:text-success-200"
                      : isPicked
                        ? "border-[#B5121B] bg-primary/5 text-foreground"
                        : "border-border bg-background text-foreground hover:border-primary"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="mt-2 text-base font-semibold text-foreground">
            {picked === null ? "" : picked === quiz.correctIndex ? "Isso mesmo! 🎉" : `Quase! A resposta certa é “${quiz.options[quiz.correctIndex]}”, destacada em verde.`}
          </p>
          {picked !== null && quiz.explanation && <p className="mt-1 text-base leading-7 text-foreground">{quiz.explanation}</p>}
          <p className="text-base text-muted-foreground">Fonte: {quiz.sourceUrl ? <a className="underline" href={quiz.sourceUrl} target="_blank" rel="noopener noreferrer">{quiz.source}</a> : quiz.source} · {quiz.licenseUrl ? <a className="underline" href={quiz.licenseUrl} target="_blank" rel="noopener noreferrer">{quiz.license}</a> : quiz.license}{quiz.license.includes("BY-SA") ? " · conteúdo compartilhado sob a mesma licença (compartilhamento igual)" : ""}</p>
        </div>
      )}
      {imageTerm && (
        <div>
          <Button type="button" variant="outline" onClick={loadImages} disabled={loadingImages} className="min-h-11 gap-2 text-base font-bold">
            {loadingImages ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ImageIcon size={16} aria-hidden />}
            Ver imagens de “{imageTerm}” (Wikimedia Commons)
          </Button>
          {images !== null && images.length === 0 && (
            <p className="mt-2 text-base text-muted-foreground">Nenhuma imagem licenciada encontrada agora.</p>
          )}
          {images && images.length > 0 && (
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((image) => (
                <li key={image.descriptionUrl}>
                  <a href={image.descriptionUrl} target="_blank" rel="noopener noreferrer" className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- imagem externa licenciada, lazy */}
                    <img src={image.imageUrl} alt={image.title} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-lg object-cover" />
                    <span className="mt-1 block text-base font-semibold text-foreground">{image.license}{image.author ? ` · ${image.author}` : ""}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
