"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Video, Gauge, CheckCircle2, StickyNote, Plus, Trash2, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MediaPlayerProps { type: "audio" | "video"; url: string; title?: string; mediaKey?: string; lessonId?: number; onCompleteLesson?: (lessonId: number) => void; }
interface NoteItem { id: string; time: number; timeFormatted: string; text: string; }
const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25];

export function MediaPlayer({ type, url, title, lessonId, onCompleteLesson }: MediaPlayerProps) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement>(null);
  const [speed, setSpeed] = useState(1);
  const [ended, setEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [newNoteText, setNewNoteText] = useState("");
  const [notesLoading, setNotesLoading] = useState(Boolean(lessonId));
  const [notesSaving, setNotesSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (!lessonId) {
        setNotesLoading(false);
        return;
      }
      void (async () => {
        try {
          const response = await fetch(`/api/media-notes?lessonId=${lessonId}`, { cache: "no-store", signal: controller.signal });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as anotações.");
          if (!controller.signal.aborted) setNotes(payload.notes || []);
        } catch {
          if (!controller.signal.aborted) toast.error("Não foi possível carregar as anotações persistidas.");
        } finally {
          if (!controller.signal.aborted) setNotesLoading(false);
        }
      })();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [lessonId]);

  const handleTimeUpdate = () => { if (mediaRef.current) setCurrentTime(mediaRef.current.currentTime); };
  const handleEnded = () => { setEnded(true); if (lessonId && onCompleteLesson) onCompleteLesson(lessonId); };
  const changeSpeed = (newSpeed: number) => { setSpeed(newSpeed); if (mediaRef.current) mediaRef.current.playbackRate = newSpeed; };
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;

  const handleAddNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!lessonId) { toast.error("Esta mídia não está vinculada a uma aula persistível."); return; }
    if (!newNoteText.trim()) return;
    setNotesSaving(true);
    try {
      const response = await fetch("/api/media-notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, time: currentTime, text: newNoteText.trim() }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível salvar a anotação.");
      setNotes((current) => [...current, payload.note]);
      setNewNoteText("");
      toast.success("Anotação salva no banco de dados.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar a anotação."); }
    finally { setNotesSaving(false); }
  };

  const handleDeleteNote = async (id: string) => {
    if (!lessonId) return;
    const response = await fetch("/api/media-notes", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, id }) });
    if (!response.ok) { toast.error("Não foi possível remover a anotação."); return; }
    setNotes((current) => current.filter((note) => note.id !== id));
    toast.info("Anotação removida do banco de dados.");
  };
  const handleJumpToNote = (time: number) => { if (mediaRef.current) { mediaRef.current.currentTime = time; void mediaRef.current.play(); } };
  if (!url) return null;
  const isYouTube = url.includes("youtube.com") || url.includes("youtu.be");

  return <div className="surface-card my-6 space-y-4 overflow-hidden p-4 sm:p-6"><div className="flex flex-col justify-between gap-2 border-b border-border/60 pb-3 sm:flex-row sm:items-center"><div className="flex items-center gap-2 text-base font-black uppercase tracking-wider text-primary">{type === "video" ? <Video size={16} /> : <Headphones size={16} />}{title || (type === "video" ? "Vídeo Complementar / Aula" : "Áudio / Listening")}</div>{!isYouTube && <div className="flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-base font-semibold"><Gauge size={13} className="text-muted-foreground" />{PLAYBACK_SPEEDS.map((value) => <button key={value} onClick={() => changeSpeed(value)} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded px-2 py-2 ${speed === value ? "bg-primary font-bold text-white" : "text-muted-foreground hover:text-foreground"}`}>{value}x</button>)}</div>}</div>{type === "video" ? (isYouTube ? <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black"><iframe src={url.includes("embed") ? url : url.replace("watch?v=", "embed/").replace("youtu.be/", "youtube.com/embed/")} title={title || "Vídeo"} className="absolute inset-0 h-full w-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div> : <video ref={mediaRef as React.RefObject<HTMLVideoElement>} onTimeUpdate={handleTimeUpdate} onEnded={handleEnded} controls className="w-full rounded-xl bg-black shadow-md" src={url}>Seu navegador não suporta a tag de vídeo.</video>) : <audio ref={mediaRef as React.RefObject<HTMLAudioElement>} onTimeUpdate={handleTimeUpdate} onEnded={handleEnded} controls className="w-full" src={url}>Seu navegador não suporta a tag de áudio.</audio>}{ended && lessonId && onCompleteLesson && <div className="flex items-center justify-between rounded-xl border border-success-200 bg-success-50 p-3"><span className="flex items-center gap-1.5 text-base font-bold text-success-800"><CheckCircle2 size={16} /> Mídia concluída.</span><Button size="sm" onClick={() => onCompleteLesson(lessonId)} className="min-h-11 bg-success-600 text-base text-white hover:bg-success-700">Confirmar conclusão</Button></div>}<div className="space-y-3 border-t border-border/60 pt-4"><div className="flex items-center justify-between"><h4 className="flex items-center gap-1.5 text-base font-bold uppercase text-foreground"><StickyNote size={15} className="text-primary" /> Anotações persistidas ({notes.length})</h4><span className="font-mono text-base text-muted-foreground">Atual: {formatTime(currentTime)}</span></div>{!lessonId ? <p className="rounded-xl border border-dashed border-border p-4 text-base text-muted-foreground">Esta mídia não está vinculada a uma aula e não pode receber anotações persistidas.</p> : <><form onSubmit={(event) => void handleAddNote(event)} className="flex gap-2"><Input placeholder="Escreva uma nota neste momento…" value={newNoteText} onChange={(event) => setNewNoteText(event.target.value)} className="min-h-11 bg-background text-base" /><Button type="submit" size="sm" disabled={notesSaving} className="min-h-11 shrink-0 gap-1 bg-primary text-base font-bold text-white hover:bg-primary/90">{notesSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Salvar</Button></form>{notesLoading ? <div className="flex items-center gap-2 text-base text-muted-foreground"><Loader2 size={14} className="animate-spin" /> Carregando registros persistidos…</div> : notes.length > 0 && <div className="max-h-48 space-y-2 overflow-y-auto pr-1">{notes.map((note) => <div key={note.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/40 p-2.5 text-base"><div className="flex min-w-0 items-center gap-2.5"><button type="button" onClick={() => handleJumpToNote(note.time)} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded bg-primary/10 px-3 py-2 font-bold text-primary hover:bg-brand-200"><Clock size={12} /> {note.timeFormatted}</button><span className="truncate font-medium text-foreground">{note.text}</span></div><button type="button" onClick={() => void handleDeleteNote(note.id)} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center p-2 text-muted-foreground hover:text-primary" title="Excluir nota"><Trash2 size={14} /></button></div>)}</div>}</>}</div></div>;
}
