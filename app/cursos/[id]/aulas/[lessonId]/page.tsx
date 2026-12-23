"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, CheckCircle2, Download, Eye, ExternalLink, TrendingUp, Mic, Square, Loader2, FileText, Video, PartyPopper, Share2, ShieldAlert, Trash2, Target, ClipboardCheck, RotateCcw, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DownloadMaterialButton } from "@/components/download-material-button";

interface SpeakingAttempt {
  id: number;
  attemptNumber: number;
  audioResponseUrl: string;
  aiScore: number | null;
  aiFeedback: string | null;
  aiSuggestions: string | null;
  teacherFeedback?: string | null;
  teacherAudioFeedbackUrl?: string | null;
  submittedAt: string;
}

interface MaterialItem {
  id: number;
  title: string;
  description: string | null;
  category: string;
  level: string;
}

interface LessonData {
  id: number;
  title: string;
  description: string | null;
  content?: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  type: string;
  order?: number;
  pedagogy?: {
    learningObjectives: string[];
    evidenceOfLearning: string[];
  };
}

export default function LessonPageClient() {
  const params = useParams();
  const courseId = params.id as string;
  const lessonId = params.lessonId as string;
  const searchParams = useSearchParams();
  const offerId = searchParams.get("offerId");
  const offerQuery = offerId ? `&offerId=${encodeURIComponent(offerId)}` : "";
  const courseContextQuery = offerId ? `?offerId=${encodeURIComponent(offerId)}` : "";

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseAudioUrl, setCourseAudioUrl] = useState<string | null>(null);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [navigation, setNavigation] = useState<{ previous: { id: number; title: string } | null; next: { id: number; title: string } | null }>({ previous: null, next: null });
  const [completed, setCompleted] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [certificateCelebration, setCertificateCelebration] = useState<{ id: number; downloadUrl: string; certificateCode?: string | null } | null>(null);
  const [personalNote, setPersonalNote] = useState("");
  const [noteDeletedByAdminAt, setNoteDeletedByAdminAt] = useState<string | null>(null);
  const [noteDeletedByAdminEmail, setNoteDeletedByAdminEmail] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [deletingNote, setDeletingNote] = useState(false);
  const [confirmDeleteNote, setConfirmDeleteNote] = useState(false);
  const [listeningCompleted, setListeningCompleted] = useState(false);
  const [savingListening, setSavingListening] = useState(false);

  const [listeningActivity, setListeningActivity] = useState<{ id: number; title: string } | null>(null);
  const [speakingActivity, setSpeakingActivity] = useState<{ id: number; title: string } | null>(null);
  const [speakingHistory, setSpeakingHistory] = useState<SpeakingAttempt[]>([]);
  const [latestFeedback, setLatestFeedback] = useState<(SpeakingAttempt & { previousScore: number | null; improvement: number | null }) | null>(null);
  const [speakingReview, setSpeakingReview] = useState<{ feedback: string | null; audioUrl: string | null } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [savingSpeaking, setSavingSpeaking] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const loadLesson = async () => {
      try {
        setLoadingInitial(true);
        const res = await fetch(`/api/lessons/${lessonId}/detail${courseContextQuery}`);
        if (!res.ok) throw new Error("Não foi possível carregar os dados da aula.");
        const json = await res.json();
        setLesson(json.lesson);
        setCourseTitle(json.course?.title || "");
        setCourseAudioUrl(json.course?.audioUrl || null);
        setMaterials(json.materials || []);
        setNavigation(json.navigation || { previous: null, next: null });
        setCompleted(json.completed);
        const noteRes = await fetch(`/api/notes?lessonId=${lessonId}${offerQuery}`);
        if (noteRes.ok) {
          const noteJson = await noteRes.json();
          const savedNote = noteJson.note;
          setPersonalNote(savedNote?.note || "");
          setNoteDeletedByAdminAt(savedNote?.deletedByAdminAt || null);
          setNoteDeletedByAdminEmail(savedNote?.deletedByAdminEmail || null);
        }

        const listeningAct = json.activities?.find((a: any) => a.type === "listening");
        if (listeningAct) {
          setListeningActivity(listeningAct);
          const listeningRes = await fetch(`/api/activities/${listeningAct.id}/progress`, { cache: "no-store" });
          if (listeningRes.ok) {
            const listeningJson = await listeningRes.json();
            setListeningCompleted(Boolean(listeningJson.completed));
          }
        }

        const speakingAct = json.activities?.find((a: any) => a.type === "speaking");
        if (speakingAct) {
          setSpeakingActivity(speakingAct);
          const speakingProgress = json.activityProgress?.find((progress: any) => progress.activityId === speakingAct.id);
          if (speakingProgress?.status === "in_progress" && (speakingProgress.teacherFeedback || speakingProgress.teacherAudioFeedbackUrl)) {
            setSpeakingReview({ feedback: speakingProgress.teacherFeedback || null, audioUrl: speakingProgress.teacherAudioFeedbackUrl || null });
          } else {
            setSpeakingReview(null);
          }
          const attRes = await fetch(`/api/speaking/attempts?activityId=${speakingAct.id}`);
          if (attRes.ok) {
            const attJson = await attRes.json();
            setSpeakingHistory(attJson.attempts || []);
            if (attJson.attempts?.[0]) {
              setLatestFeedback({ ...attJson.attempts[0], previousScore: null, improvement: null });
            }
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Não foi possível carregar os dados da aula.");
      } finally {
        setLoadingInitial(false);
      }
    };
    void loadLesson();
  }, [lessonId, courseContextQuery, offerQuery]);

  const savePersonalNote = async () => {
    setSavingNote(true);
    try {
      const response = await fetch("/api/notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId: Number(lessonId), offerId: offerId ? Number(offerId) : undefined, note: personalNote }) });
      if (!response.ok) throw new Error("Não foi possível salvar sua anotação.");
      toast.success("Anotação salva para esta aula.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Erro ao salvar anotação."); } finally { setSavingNote(false); }
  };

  const deletePersonalNote = async () => {
    if (deletingNote) return;
    setDeletingNote(true);
    try {
      const response = await fetch(`/api/notes?lessonId=${Number(lessonId)}${offerQuery}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível excluir sua anotação.");
      setPersonalNote("");
      setConfirmDeleteNote(false);
      toast.success("Anotação excluída com sucesso.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir sua anotação.");
    } finally {
      setDeletingNote(false);
    }
  };

  const handleToggleComplete = async () => {
    setLoadingProgress(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/progress${courseContextQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !completed }),
      });
      const payload = await res.json();
      if (res.ok) {
        setCompleted(!completed);
        toast.success(!completed ? "Aula marcada como concluída com sucesso!" : "Aula marcada como pendente.");
        if (payload.certificate?.downloadUrl) {
          toast.success("Parabéns! 100% concluído: Seu certificado PDF foi emitido automaticamente.");
          setCertificateCelebration(payload.certificate);
        }
      } else {
        toast.error(payload.error || "Erro ao atualizar progresso da aula.");
      }
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setLoadingProgress(false);
    }
  };

  const updateListeningProgress = async (completed: boolean) => {
    if (!listeningActivity) {
      toast.error("Nenhuma atividade de Listening vinculada a esta aula.");
      return;
    }
    setSavingListening(true);
    try {
      const response = await fetch(`/api/activities/${listeningActivity.id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar o Listening.");
      setListeningCompleted(completed);
      if (completed) {
        toast.success("Parabéns! Atividade de Listening concluída.", {
          action: {
            label: "Desfazer",
            onClick: () => {
              void updateListeningProgress(false);
            },
          },
        });
      } else {
        toast.success("Conclusão do Listening desfeita.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao atualizar a atividade de Listening.");
    } finally {
      setSavingListening(false);
    }
  };

  const submitSpeakingAudio = async (file: File) => {
    if (!speakingActivity) {
      toast.error("Nenhuma atividade de Speaking vinculada a esta aula.");
      return;
    }
    setSavingSpeaking(true);
    try {
      const formData = new FormData();
      formData.append("activityId", String(speakingActivity.id));
      formData.append("audio", file);
      const res = await fetch("/api/speaking/attempts", { method: "POST", body: formData });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Erro ao salvar gravação.");
      setSpeakingHistory((current) => [payload.attempt, ...current]);
      setLatestFeedback({ ...payload.attempt, aiScore: null, aiFeedback: "Gravação recebida. Aguardando avaliação do professor.", teacherFeedback: null, teacherAudioFeedbackUrl: null, previousScore: null, improvement: null });
      setSpeakingReview(null);
      toast.success("Gravação enviada. Aguardando avaliação do professor.", {
        action: {
          label: "Desfazer",
          onClick: () => {
            void undoSpeakingCompletion();
          },
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao enviar áudio.");
    } finally {
      setSavingSpeaking(false);
    }
  };

  const undoSpeakingCompletion = async () => {
    if (!speakingActivity || savingSpeaking) return;
    setSavingSpeaking(true);
    try {
      const response = await fetch(`/api/activities/${speakingActivity.id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: false }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível desfazer a conclusão de Speaking.");
      toast.success("Conclusão do Speaking desfeita. O histórico da gravação foi preservado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao desfazer a conclusão de Speaking.");
    } finally {
      setSavingSpeaking(false);
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Seu navegador não suporta gravação de áudio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void submitSpeakingAudio(new File([blob], `speaking-${Date.now()}.webm`, { type: blob.type }));
        recorderRef.current = null;
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      toast.success("Gravando... Fale sua resposta e clique em finalizar.");
    } catch {
      toast.error("Não foi possível acessar o microfone.");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
  };

  if (loadingInitial) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
        <Loader2 className="animate-spin text-primary" size={40} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border bg-white shadow-sm dark:border-border dark:bg-card">
        <div className="container max-w-4xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <Link href={`/cursos/${courseId}${courseContextQuery}`} className="flex min-w-0 items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:text-foreground font-semibold transition" title={courseTitle ? `Voltar ao curso ${courseTitle}` : "Voltar ao curso"}>
            <ChevronLeft size={20} className="shrink-0" /> <span className="truncate">Voltar ao Curso{courseTitle ? ` (${courseTitle})` : ""}</span>
          </Link>
          <span className="shrink-0 text-base font-mono font-bold text-muted-foreground">{lesson?.order ? `Aula #${lesson.order}` : "Aula"}</span>
        </div>
      </header>

      <div className="container max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div className="bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center border border-border shadow-lg relative">
          {lesson?.videoUrl ? (
            <iframe src={lesson.videoUrl.includes("youtube.com") || lesson.videoUrl.includes("youtu.be") ? lesson.videoUrl.replace("watch?v=", "embed/") : lesson.videoUrl} className="w-full h-full border-0" title={lesson.title} allowFullScreen />
          ) : (
            <div className="text-center space-y-2 px-6">
              <Video size={48} className="mx-auto text-primary animate-pulse" />
              <p className="text-base font-bold text-white">Esta aula não tem vídeo</p>
              <p className="text-base text-muted-foreground">Os materiais e as atividades estão abaixo.</p>
            </div>
          )}
        </div>

        <section className="surface-card space-y-6 p-5 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
            <div className="min-w-0">
              {lesson?.type && <span className="text-base font-bold uppercase tracking-wider text-primary">{lesson.type}</span>}
              <h1 className="text-2xl font-extrabold text-foreground dark:text-foreground mt-1 break-words">{lesson?.title || "Aula"}</h1>
              <p className="text-base text-muted-foreground mt-1">Minhas aulas</p>
            </div>
            <Button onClick={handleToggleComplete} disabled={loadingProgress} className={`gap-2 font-bold h-12 px-6 rounded-lg ${completed ? "bg-success-600 hover:bg-success-700 text-white" : ""}`}>
              <CheckCircle2 size={18} />
              {completed ? "Aula Concluída" : "Marcar como Concluída"}
            </Button>
          </div>

          {lesson?.description && (
            <div className="space-y-4">
              <h3 className="font-bold text-lg text-foreground dark:text-foreground">Descrição & Orientações da Aula</h3>
              <p className="text-muted-foreground dark:text-muted-foreground text-base leading-relaxed whitespace-pre-wrap">
                {lesson.description}
              </p>
            </div>
          )}

          {lesson?.content && (
            <section className="space-y-3" aria-labelledby="lesson-content-title">
              <h2 id="lesson-content-title" className="font-bold text-lg text-foreground dark:text-foreground">Conteúdo da aula</h2>
              <div className="space-y-3 text-base leading-7 text-foreground dark:text-foreground">
                {lesson.content.split(/\n{2,}/).map((block, index) => {
                  const text = block.trim();
                  if (!text) return null;
                  if (text.startsWith("## ")) return <h3 key={index} className="pt-2 text-lg font-black">{text.slice(3)}</h3>;
                  if (text.startsWith("# ")) return <h3 key={index} className="pt-2 text-xl font-black">{text.slice(2)}</h3>;
                  return <p key={index} className="whitespace-pre-wrap">{text}</p>;
                })}
              </div>
            </section>
          )}

          {lesson?.pedagogy && (lesson.pedagogy.learningObjectives.length > 0 || lesson.pedagogy.evidenceOfLearning.length > 0) && (
            <section className="rounded-lg border border-primary/15 bg-primary/5 p-5 dark:border-primary/30 dark:bg-brand-950/20" aria-labelledby="lesson-pedagogy-title">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2"><Target size={19} className="text-primary" /><h2 id="lesson-pedagogy-title" className="font-bold text-foreground dark:text-foreground dark:text-foreground">Roteiro de aprendizagem</h2></div>
                <p className="text-base font-medium text-muted-foreground dark:text-muted-foreground">Use este roteiro para orientar sua prática.</p>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {lesson.pedagogy.learningObjectives.length > 0 && <div className="rounded-xl bg-card/80 p-4 dark:bg-background/60"><h3 className="flex items-center gap-2 text-base font-bold text-primary dark:text-brand-200"><Target size={16} /> Ao concluir esta aula, você poderá</h3><ul className="mt-3 space-y-2 text-base leading-6 text-foreground dark:text-muted-foreground">{lesson.pedagogy.learningObjectives.map((objective, index) => <li key={`${objective}-${index}`} className="flex gap-2"><span aria-hidden="true" className="text-primary">•</span><span>{objective}</span></li>)}</ul></div>}
                {lesson.pedagogy.evidenceOfLearning.length > 0 && <div className="rounded-xl bg-card/80 p-4 dark:bg-background/60"><h3 className="flex items-center gap-2 text-base font-bold text-primary dark:text-brand-200"><ClipboardCheck size={16} /> Como demonstrar sua aprendizagem</h3><ul className="mt-3 space-y-2 text-base leading-6 text-foreground dark:text-muted-foreground">{lesson.pedagogy.evidenceOfLearning.map((evidence, index) => <li key={`${evidence}-${index}`} className="flex gap-2"><span aria-hidden="true" className="text-primary">•</span><span>{evidence}</span></li>)}</ul></div>}
              </div>
            </section>
          )}

          <div className="border-t border-border pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-base text-foreground dark:text-foreground">Minhas anotações</h3><span className="text-base font-semibold text-muted-foreground">Salvas por aula</span></div>
            {noteDeletedByAdminAt ? (
              <div className="flex items-start gap-2 rounded-lg border border-warn-200 bg-warn-50 p-4 text-base text-warn-800"><ShieldAlert size={18} className="mt-0.5 shrink-0" /><p>Esta anotação foi excluída por um administrador{noteDeletedByAdminEmail ? ` (${noteDeletedByAdminEmail})` : ""} em {new Date(noteDeletedByAdminAt).toLocaleString("pt-BR")}. O conteúdo original não pode mais ser editado.</p></div>
            ) : (
              <><label htmlFor="anotacao-pessoal" className="sr-only">Minha anotação desta aula</label><textarea id="anotacao-pessoal" value={personalNote} onChange={(event) => setPersonalNote(event.target.value)} placeholder="Registre vocabulário, dúvidas e observações importantes..." className="min-h-28 w-full rounded-lg border border-border bg-muted/60 p-4 text-base text-foreground outline-none focus:border-primary" /><div className="flex flex-wrap gap-2"><Button onClick={savePersonalNote} disabled={savingNote || deletingNote} variant="outline" className="gap-2 rounded-lg border-border font-bold">{savingNote && <Loader2 className="animate-spin" size={16} />} Salvar anotação</Button>{personalNote.trim() && <Button onClick={() => setConfirmDeleteNote(true)} disabled={savingNote || deletingNote} variant="destructive" className="gap-2 font-bold">{deletingNote ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />} Excluir anotação</Button>}</div></>
            )}
          </div>

          <div className="border-t border-border pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-base text-foreground dark:text-foreground">Materiais Complementares da Aula ({materials.length})</h3>
              <span className="text-base font-semibold text-success-600 bg-success-50 px-2.5 py-1 rounded-full">Oficiais</span>
            </div>
            {materials.length === 0 ? (
              <p className="text-base text-muted-foreground py-3">Nenhum material extra anexado a esta aula ainda.</p>
            ) : (
              <div className="grid gap-3">
                {materials.map((mat) => (
                  <div key={mat.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-muted/60 border border-border gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-10 h-10 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
                        <FileText size={20} />
                      </div>
                      <div>
                        <p className="font-bold text-base text-foreground dark:text-foreground break-words">{mat.title}</p>
                        <p className="text-base text-muted-foreground">{mat.category} · Nível {mat.level}</p>
                      </div>
                    </div>
                    <DownloadMaterialButton materialId={mat.id} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-border pt-6 space-y-6">
            <h3 className="font-bold text-lg text-foreground dark:text-foreground">Atividades Práticas (Listening & Speaking)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 rounded-lg bg-primary/5 dark:bg-primary/15 border border-primary/25 dark:border-primary/30 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-base font-bold uppercase tracking-wider text-primary dark:text-brand-200 bg-white dark:bg-black/20 px-3 py-1 rounded-full shadow-xs">Compreensão Auditiva</span><span className="text-base text-muted-foreground dark:text-muted-foreground font-medium">Listening Exercise</span></div>
                <h4 className="font-bold text-foreground dark:text-foreground dark:text-foreground text-base">Ouça o áudio de referência</h4>
                <p className="text-base text-muted-foreground dark:text-muted-foreground dark:text-muted-foreground leading-relaxed">Pratique a escuta ativa acompanhando o diálogo principal da aula.</p>
                {(lesson?.audioUrl || courseAudioUrl) ? (
                  <>
                    <audio controls preload="metadata" src={lesson?.audioUrl || courseAudioUrl || undefined} className="w-full" aria-label={`Áudio de listening da aula ${lesson?.title || lessonId}`} />
                    <Button
                      onClick={() => void updateListeningProgress(!listeningCompleted)}
                      disabled={savingListening || !listeningActivity}
                      className={`w-full gap-2 rounded-lg font-bold text-base ${listeningCompleted ? "bg-success-600 hover:bg-success-700 text-white" : ""}`}
                      aria-pressed={listeningCompleted}
                    >
                      {savingListening ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      {listeningCompleted ? "Desfazer conclusão do Listening" : "Marcar Listening como Concluído"}
                    </Button>
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed border-primary/25 dark:border-primary/30 bg-card/70 dark:bg-black/20 px-4 py-3 text-base text-muted-foreground dark:text-muted-foreground dark:text-muted-foreground">
                    O áudio de listening ainda não foi vinculado a esta aula.
                  </div>
                )}
              </div>

              <div className="p-6 rounded-lg bg-brand-50 dark:bg-primary/15 border border-brand-100 dark:border-primary/30 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-base font-bold uppercase tracking-wider text-brand-600 dark:text-brand-200 bg-white dark:bg-black/20 px-3 py-1 rounded-full shadow-xs">Prática de Pronúncia</span><span className="text-base text-success-600 font-bold bg-success-50 px-2 py-0.5 rounded-full">Speaking Ativo</span></div>
                <h4 className="font-bold text-foreground dark:text-foreground text-base">Grave sua voz e acompanhe suas tentativas</h4>
                <p className="text-base text-muted-foreground dark:text-muted-foreground leading-relaxed">{speakingActivity ? speakingActivity.title : "Atividade de conversação guiada."}</p>
                <div className="pt-2 space-y-3">
                  {speakingReview && (
                    <div className="rounded-xl border border-warn-300 bg-warn-50 p-4 text-base text-warn-950 dark:border-warn-800 dark:bg-warn-950/35 dark:text-warn-100" role="status">
                      <div className="flex items-center gap-2 font-bold"><RotateCcw size={17} className="text-warn-700 dark:text-warn-300" /> Nova tentativa orientada</div>
                      <p className="mt-2 text-base leading-5">{speakingReview.feedback || "Seu professor solicitou uma nova tentativa. Revise a orientação recebida e grave uma resposta atualizada."}</p>
                      {speakingReview.audioUrl && <audio controls src={speakingReview.audioUrl} className="mt-3 h-8 w-full" aria-label="Orientação em áudio do professor" />}
                      <p className="mt-2 text-base font-semibold">Sua tentativa anterior e a devolutiva continuam preservadas no histórico.</p>
                    </div>
                  )}
                  <Button disabled={!speakingActivity || savingSpeaking} onClick={isRecording ? stopRecording : startRecording} className={`w-full py-3 rounded-lg text-white font-bold text-base ${isRecording ? "bg-[#333333] hover:bg-[#1F1F1F]" : "bg-brand-600 hover:bg-brand-700"}`}>
                    {savingSpeaking ? <><Loader2 size={14} className="mr-2 animate-spin" /> Salvando...</> : isRecording ? <><Square size={14} className="mr-2" /> Parar gravação</> : <><Mic size={14} className="mr-2" /> {speakingReview ? "Enviar nova tentativa orientada" : speakingHistory.length > 0 ? "Regravar e comparar evolução" : "Gravar tentativa"}</>}
                  </Button>
                  <label htmlFor="speaking-arquivo" className="block rounded-lg border border-dashed border-brand-100 bg-card/70 p-3 text-base text-muted-foreground dark:text-muted-foreground">Enviar arquivo de áudio
                    <input id="speaking-arquivo" type="file" accept="audio/*" disabled={!speakingActivity || savingSpeaking} onChange={(e) => { const f = e.target.files?.[0]; if (f) void submitSpeakingAudio(f); e.currentTarget.value = ""; }} className="mt-2 block w-full text-base file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-base file:font-bold file:text-white" />
                  </label>

                  {latestFeedback && <div className="p-4 rounded-xl bg-white dark:bg-black/20 border border-brand-100 dark:border-primary/30 space-y-2 animate-fadeIn"><div className="flex items-center justify-between"><span className="text-base font-bold text-brand-700">Resultado da tentativa</span><span className="text-base font-extrabold px-2 py-0.5 rounded bg-success-100 text-success-800">Aguardando nota</span></div><p className="flex items-start gap-2 text-base font-semibold text-primary"><MessageSquare size={14} className="mt-0.5 shrink-0" /><span>{latestFeedback.teacherFeedback || "Gravação recebida. Aguardando avaliação do professor."}</span></p>{latestFeedback.teacherAudioFeedbackUrl && <audio controls src={latestFeedback.teacherAudioFeedbackUrl} className="h-8 w-full" aria-label="Feedback em áudio do professor" />}</div>}

                  {speakingHistory.length > 0 && <div className="pt-2 border-t border-brand-50"><p className="text-base font-bold text-foreground mb-2">Histórico ({speakingHistory.length})</p><div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">{speakingHistory.map((item) => <div key={item.id} className="flex items-center justify-between bg-white dark:bg-black/20 p-2 rounded-lg text-base border border-brand-50 dark:border-primary/30"><span className="font-semibold text-foreground">Tentativa #{item.attemptNumber}</span><div className="flex items-center gap-2">{item.audioResponseUrl && <audio controls src={item.audioResponseUrl} className="h-6 max-w-[120px]" />}<span className="font-bold text-brand-600">Aguardando nota</span></div></div>)}</div></div>}
                </div>
              </div>
            </div>
          </div>
          <nav className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between" aria-label="Navegação entre aulas">
            {navigation.previous ? <Link href={`/cursos/${courseId}/aulas/${navigation.previous.id}${courseContextQuery}`} className="btn-secondary inline-flex min-h-12 items-center justify-center break-words text-center">← Aula anterior: {navigation.previous.title}</Link> : <span />}
            {navigation.next && <Link href={`/cursos/${courseId}/aulas/${navigation.next.id}${courseContextQuery}`} className="btn-primary inline-flex min-h-12 items-center justify-center break-words text-center">Próxima aula: {navigation.next.title} →</Link>}
          </nav>
        </section>
      </div>

      <ConfirmDialog
        open={confirmDeleteNote}
        title="Excluir anotação desta aula?"
        description="A anotação será removida da sua conta. O progresso da aula, atividades e certificado não serão alterados."
        busy={deletingNote}
        onCancel={() => { if (!deletingNote) setConfirmDeleteNote(false); }}
        onConfirm={() => void deletePersonalNote()}
      />
      {certificateCelebration && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="certificate-celebration-title">
          <div className="modal-panel relative w-full max-w-lg rounded-lg border border-primary/25 bg-white p-5 sm:p-8 text-center shadow-2xl animate-in fade-in zoom-in-95">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-primary" />
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-warn-100 text-warn-600 animate-bounce"><PartyPopper size={42} /></div>
            <p className="text-base font-black uppercase tracking-[0.2em] text-primary">Conquista desbloqueada</p>
            <h2 id="certificate-celebration-title" className="mt-2 text-3xl font-black text-foreground">Parabéns! Curso concluído.</h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground dark:text-muted-foreground">Seu certificado foi gerado automaticamente e já está disponível para download.</p>
            {certificateCelebration.certificateCode && <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 font-mono text-base font-bold text-muted-foreground dark:text-muted-foreground">Código: {certificateCelebration.certificateCode}</p>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a href={certificateCelebration.downloadUrl} download target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3.5 text-base font-black text-white shadow-lg shadow-primary/25 transition hover:bg-[#8F0E15]"><Download size={18} /> Baixar certificado PDF</a>
              <button onClick={() => { const publicUrl = certificateCelebration.certificateCode ? `${window.location.origin}/verificar/${encodeURIComponent(certificateCelebration.certificateCode)}` : `${window.location.origin}${certificateCelebration.downloadUrl}`; const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(publicUrl)}`; window.open(shareUrl, "_blank", "noopener,noreferrer"); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0A66C2] bg-[#0A66C2] px-5 py-3.5 text-base font-black text-white transition hover:bg-[#084d91]"><Share2 size={18} /> Compartilhar no LinkedIn</button>
            </div>
            <button onClick={() => setCertificateCelebration(null)} className="mt-5 inline-flex min-h-11 items-center text-base font-bold text-muted-foreground underline-offset-4 hover:text-foreground dark:text-foreground hover:underline">Continuar estudando</button>
          </div>
        </div>
      )}
    </div>
  );
}
