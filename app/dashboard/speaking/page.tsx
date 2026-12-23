"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Info, Loader2, Mic, Square, Volume2 } from "lucide-react";

type SpeakingActivity = { id: number; courseId: number; title: string; description: string | null };

export default function SpeakingPracticePage() {
  const [activities, setActivities] = useState<SpeakingActivity[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard/speaking-practice", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as atividades.");
        if (!cancelled) { setActivities(payload.activities || []); setSelectedId(payload.activities?.[0]?.id ?? null); }
      })
      .catch(() => { if (!cancelled) { setActivities([]); setLoadError(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [retryCount]);

  const selected = activities.find((activity) => activity.id === selectedId) || null;

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Este navegador não oferece gravação de áudio aqui. Tente no Chrome atualizado.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicError("O microfone não foi liberado. Permita o acesso ao microfone no navegador e tente de novo.");
      return;
    }
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      setAudioUrl(URL.createObjectURL(blob));
      stream.getTracks().forEach((track) => track.stop());
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setAudioUrl(null);
    setIsRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 font-sans">
      <header><Link href="/dashboard" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-base font-bold text-primary hover:text-[#8F0E15] hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Voltar ao dashboard</Link><h1 className="mt-3 text-3xl font-black text-foreground">Prática de speaking</h1><p className="mt-2 max-w-2xl text-base leading-6 text-muted-foreground">Escolha uma atividade de speaking cadastrada nos seus cursos e grave uma prévia para revisão. Esta página não atribui notas nem simula envio ao professor.</p></header>

      {loading ? <div role="status" aria-live="polite" className="surface-card flex items-center justify-center gap-2 p-6 text-base text-muted-foreground sm:p-10"><Loader2 className="animate-spin" size={18} /> Consultando atividades reais…</div> : loadError ? <div role="alert" className="empty-state p-6 sm:p-10"><Info className="mx-auto text-muted-foreground" size={26} aria-hidden="true" /><h2 className="mt-4 text-lg font-black text-foreground">Não foi possível consultar suas atividades</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Isso não quer dizer que não haja atividade cadastrada — a consulta falhou. Tente de novo.</p><button type="button" onClick={() => { setLoading(true); setLoadError(false); setRetryCount((count) => count + 1); }} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div> : activities.length === 0 ? <div className="empty-state p-6 sm:p-10"><Info className="mx-auto text-muted-foreground" size={26} aria-hidden="true" /><h2 className="mt-4 text-lg font-black text-foreground">Nenhuma atividade de speaking encontrada</h2><p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">Não há uma atividade do tipo speaking cadastrada em uma turma em que sua conta esteja matriculada. A página não cria frases ou atividades de exemplo. Enquanto isso, veja suas atividades ou continue um curso.</p><div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/dashboard/atividades" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver minhas atividades</Link><Link href="/dashboard/cursos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Meus cursos</Link></div></div> : <section className="surface-card space-y-6 p-5 sm:p-8"><div><label htmlFor="speaking-activity" className="mb-2 block text-base font-black uppercase tracking-wider text-muted-foreground">Atividade cadastrada</label><select id="speaking-activity" value={selectedId ?? ""} onChange={(event) => setSelectedId(Number(event.target.value))} className="min-h-11 w-full rounded-lg border border-border bg-background px-4 py-3 text-base font-bold text-foreground">{activities.map((activity) => <option key={activity.id} value={activity.id}>{activity.title}</option>)}</select></div>{selected && <div className="rounded-lg border border-border bg-muted/30 p-4"><div className="flex items-start gap-3"><Volume2 className="mt-0.5 shrink-0 text-primary" size={20} /><div><p className="text-base font-black uppercase tracking-wider text-muted-foreground">Orientação da atividade</p><p className="mt-1 break-words text-base font-semibold leading-6 text-foreground">{selected.description || "Esta atividade não possui orientação textual cadastrada."}</p></div></div></div>}<div className="flex flex-col items-center justify-center space-y-4 rounded-lg border border-dashed border-border bg-muted/30 p-5 sm:p-8"><button type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={`flex h-20 w-20 items-center justify-center rounded-lg text-white shadow-sm transition ${isRecording ? "animate-pulse bg-warn-600 hover:bg-warn-700" : "bg-[#B5121B] shadow-[3px_3px_0_rgba(11,31,58,0.22)] hover:bg-[#8F0E15]"}`} aria-label={isRecording ? "Parar gravação" : "Iniciar gravação"} aria-pressed={isRecording}>{isRecording ? <Square size={28} /> : <Mic size={32} />}</button><p aria-live="polite" className="text-center text-base font-black text-foreground">{isRecording ? "Gravando… clique para parar" : audioUrl ? "Prévia local pronta" : "Clique para gravar uma prévia"}</p>{audioUrl && <audio controls src={audioUrl} className="w-full max-w-md" />}{micError && <p role="alert" className="max-w-md rounded-lg border border-warn-300 bg-warn-50 px-4 py-3 text-center text-base font-semibold text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/30 dark:text-warn-200">{micError}</p>}<p className="text-center text-base leading-6 text-muted-foreground">A gravação permanece apenas nesta página e não é considerada enviada, avaliada ou salva no banco.</p></div></section>}
    </div>
  );
}
