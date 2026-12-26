"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, CheckCircle2, Download, Eye, ExternalLink, TrendingUp, Loader2, FileText, PartyPopper, Share2, ShieldAlert, Trash2, Target, ClipboardCheck, RotateCcw, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AudioRecorder } from "@/components/audio-recorder";
import { ListeningPlayer } from "@/components/listening-player";
import { SignedAudio } from "@/components/signed-audio";
import type { StudentListeningTask } from "@/lib/listening-task";
import { appendVocabularyLine } from "@/lib/notes";
import { DownloadMaterialButton } from "@/components/download-material-button";
import { WordLookup } from "@/components/word-lookup";
import { ReadingPlayer } from "@/components/reading-player";
import { parseReadingMetadata, sanitizeReadingForStudent } from "@/lib/reading";
import { WritingEditor } from "@/components/writing-editor";
import { EsaLessonMap } from "@/components/esa-lesson-map";
import { medalCelebrationMessage } from "@/lib/medal-celebration";
import { shouldRetryCompletion } from "@/lib/lesson-completion";
import { activityDescriptionText } from "@/lib/activity-text";
import { assessLessonContent, lessonDisplayTitle } from "@/lib/lesson-content";
import { parseNumericRouteId } from "@/lib/route-id";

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
  esaStage?: string | null;
  reflectionPrompt?: string | null;
  evidenceConfig?: unknown;
}

export default function LessonPageClient() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;
  const lessonId = params.lessonId as string;
  // Curso/aula são IDs numéricos; slug (ex.: ingles-a1/gramatica-a1) não
  // corresponde a registro algum: não buscar dados nem inventar a aula.
  const invalidRouteId =
    parseNumericRouteId(courseId) === null || parseNumericRouteId(lessonId) === null;
  const searchParams = useSearchParams();
  const offerId = searchParams.get("offerId");
  const offerQuery = offerId ? `&offerId=${encodeURIComponent(offerId)}` : "";
  const courseContextQuery = offerId ? `?offerId=${encodeURIComponent(offerId)}` : "";

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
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
  const [noteLoadError, setNoteLoadError] = useState<string | null>(null);
  const [listeningCompleted, setListeningCompleted] = useState(false);
  const [savingListening, setSavingListening] = useState(false);

  const [listeningActivity, setListeningActivity] = useState<{ id: number; title: string; description?: string | null; metadata?: { listening?: StudentListeningTask | null } | null } | null>(null);
  const [speakingActivity, setSpeakingActivity] = useState<{ id: number; title: string; description?: string | null } | null>(null);
  const [speakingScore, setSpeakingScore] = useState<number | null>(null);
  const [pendingAudio, setPendingAudio] = useState<File | null>(null);
  const [recorderKey, setRecorderKey] = useState(0);
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string | null>(null);
  const [transcriptText, setTranscriptText] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadRequestRef = useRef<XMLHttpRequest | null>(null);
  const togglingCompleteRef = useRef(false);
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, number>>({});
  const [listeningGrade, setListeningGrade] = useState<{ results: Array<{ questionId: string; correct: boolean; correctIndex: number; explanation: string | null }>; correctCount: number; total: number; transcript: string | null } | null>(null);
  const [answeringListening, setAnsweringListening] = useState(false);
  const [listeningAnswerError, setListeningAnswerError] = useState<string | null>(null);
  const [attemptToDelete, setAttemptToDelete] = useState<SpeakingAttempt | null>(null);
  const [deletingAttempt, setDeletingAttempt] = useState(false);
  const [readingActivities, setReadingActivities] = useState<Array<{ id: number; title: string; reading: ReturnType<typeof sanitizeReadingForStudent> }>>([]);
  const [writingActivity, setWritingActivity] = useState<{ id: number; title: string; description: string | null } | null>(null);
  const [lessonActivities, setLessonActivities] = useState<Array<{ id: number; title: string; type: string; esaStage?: string | null; metadata?: unknown }>>([]);
  const [speakingHistory, setSpeakingHistory] = useState<SpeakingAttempt[]>([]);
  const [latestFeedback, setLatestFeedback] = useState<(SpeakingAttempt & { previousScore: number | null; improvement: number | null }) | null>(null);
  const [speakingReview, setSpeakingReview] = useState<{ feedback: string | null; audioUrl: string | null } | null>(null);
  const [savingSpeaking, setSavingSpeaking] = useState(false);
  // Opt-in separado por envio de Speaking (P0 LGPD/menor): nasce
  // desmarcado a cada gravação e o servidor exige o campo.
  const [speakingConsent, setSpeakingConsent] = useState(false);

  useEffect(() => {
    if (invalidRouteId) return;
    const loadLesson = async () => {
      try {
        setLoadingInitial(true);
        setLoadError(null);
        const res = await fetch(`/api/lessons/${lessonId}/detail${courseContextQuery}`, { cache: "no-store" });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error || "Não foi possível carregar os dados da aula.");
        }
        const json = await res.json();
        setLesson(json.lesson);
        setCourseTitle(json.course?.title || "");
        setModuleTitle(json.module?.title || "");
        setCourseAudioUrl(json.course?.audioUrl || null);
        setMaterials(json.materials || []);
        setNavigation(json.navigation || { previous: null, next: null });
        setCompleted(json.completed);
        const noteRes = await fetch(`/api/notes?lessonId=${lessonId}${offerQuery}`, { cache: "no-store" });
        if (noteRes.ok) {
          const noteJson = await noteRes.json();
          const savedNote = noteJson.note;
          setPersonalNote(savedNote?.note || "");
          setNoteDeletedByAdminAt(savedNote?.deletedByAdminAt || null);
          setNoteDeletedByAdminEmail(savedNote?.deletedByAdminEmail || null);
          setNoteLoadError(null);
        } else {
          // Sem carregar, o campo fica vazio na tela mas a anotação
          // salva continua no servidor: bloquear salvar/excluir para
          // não sobrescrever o que não foi lido.
          const noteBody = await noteRes.json().catch(() => null);
          setNoteLoadError(noteBody?.error || "Não foi possível carregar sua anotação desta aula.");
        }

        const readingActs = (json.activities ?? [])
          .map((a: any) => ({ id: a.id, title: a.title, reading: parseReadingMetadata(a.metadata, { requireAnswers: false }) }))
          .filter((a: any) => a.reading)
          .map((a: any) => ({ ...a, reading: sanitizeReadingForStudent(a.reading) }));
        setReadingActivities(readingActs);

        setLessonActivities(json.activities ?? []);
        setWritingActivity(json.activities?.find((a: any) => a.type === "writing") ?? null);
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
            setSpeakingScore(attJson.score ?? null);
            if (attJson.attempts?.[0]) {
              setLatestFeedback({ ...attJson.attempts[0], previousScore: null, improvement: null });
            }
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Não foi possível carregar os dados da aula.";
        setLoadError(message);
        toast.error(message);
      } finally {
        setLoadingInitial(false);
      }
    };
    void loadLesson();
  }, [lessonId, courseContextQuery, offerQuery, reloadKey, invalidRouteId]);

  const savePersonalNote = async () => {
    if (noteLoadError) { toast.error("Recarregue a anotação antes de salvar, para não apagar a que já está salva."); return; }
    setSavingNote(true);
    try {
      const response = await fetch("/api/notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId: Number(lessonId), offerId: offerId ? Number(offerId) : undefined, note: personalNote }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível salvar sua anotação.");
      // Confirma o que o servidor guardou: preenchida tem que voltar preenchida.
      if (personalNote.trim() && data?.note?.note !== personalNote.trim()) {
        throw new Error("A anotação não foi guardada. Toque em salvar de novo.");
      }
      toast.success(personalNote.trim() ? "Anotação salva para esta aula." : "Anotação limpa.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Erro ao salvar anotação."); } finally { setSavingNote(false); }
  };

  const appendVocabularyToNote = async (noteLine: string) => {
    if (noteDeletedByAdminAt || noteLoadError) return;
    const nextNote = appendVocabularyLine(personalNote, noteLine);
    if (!nextNote) return; // já estava na anotação ou passaria do limite
    setPersonalNote(nextNote);
    try {
      const response = await fetch("/api/notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId: Number(lessonId), offerId: offerId ? Number(offerId) : undefined, note: nextNote }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.note?.note !== nextNote) {
        toast.error(data?.error || "A palavra ficou no vocabulário, mas não entrou na anotação da aula. Toque em Salvar anotação.");
      }
    } catch {
      toast.error("A palavra ficou no vocabulário, mas não entrou na anotação da aula. Toque em Salvar anotação.");
    }
  };

  const deletePersonalNote = async () => {
    if (deletingNote || noteLoadError) return;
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
    // Toque duplo no A14 não dispara duas conclusões concorrentes.
    if (togglingCompleteRef.current) return;
    togglingCompleteRef.current = true;
    const desired = !completed;
    setLoadingProgress(true);
    const postCompletion = async () => {
      const res = await fetch(`/api/lessons/${lessonId}/progress${courseContextQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed: desired,
          // Reflexão só é conferida se a aula exigir evidência (padrão: não).
          reflection: window.localStorage.getItem(`esa-reflection-${lessonId}`) ?? "",
          // Anotação preenchida vai junto e é guardada no servidor;
          // vazia não apaga nada nem trava a conclusão.
          note: noteLoadError ? "" : personalNote,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      return { res, payload };
    };
    try {
      let attempt: Awaited<ReturnType<typeof postCompletion>> | null = null;
      let networkFailed = false;
      try {
        attempt = await postCompletion();
      } catch {
        networkFailed = true;
      }
      // Falha transitória (rede/5xx): o POST é idempotente (estado
      // desejado explícito), então uma nova tentativa é segura.
      if (networkFailed || (attempt && shouldRetryCompletion(attempt.res.status) && !attempt.res.ok)) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        try {
          attempt = await postCompletion();
          networkFailed = false;
        } catch {
          networkFailed = true;
        }
      }
      if (attempt?.res.ok) {
        setCompleted(typeof attempt.payload.completed === "boolean" ? attempt.payload.completed : desired);
        toast.success(desired ? "Aula marcada como concluída com sucesso!" : "Aula marcada como pendente.");
        const celebration = medalCelebrationMessage(attempt.payload);
        if (celebration) toast.success(celebration, { duration: 20000, action: { label: "Ver medalhas", onClick: () => { router.push("/dashboard/perfil#medals-title"); } } });
        if (attempt.payload.certificate?.downloadUrl) {
          toast.success("Parabéns! 100% concluído: Seu certificado PDF foi emitido automaticamente.");
          setCertificateCelebration(attempt.payload.certificate);
        }
        return;
      }
      // Erro na resposta não prova que não gravou (conclusão
      // intermitente): reconcilia com o servidor antes de mostrar erro.
      const detailRes = await fetch(`/api/lessons/${lessonId}/detail${courseContextQuery}`, { cache: "no-store" }).catch(() => null);
      if (detailRes?.ok) {
        const detail = await detailRes.json().catch(() => null);
        if (detail && typeof detail.completed === "boolean") {
          setCompleted(detail.completed);
          if (detail.completed === desired) {
            toast.success(desired ? "Aula marcada como concluída com sucesso!" : "Aula marcada como pendente.");
            return;
          }
        }
      }
      toast.error(networkFailed ? "Erro de conexão com o servidor." : attempt?.payload.error || "Erro ao atualizar progresso da aula.");
    } finally {
      togglingCompleteRef.current = false;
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
      const listeningCelebration = medalCelebrationMessage(payload);
      if (listeningCelebration) toast.success(listeningCelebration, { duration: 20000, action: { label: "Ver medalhas", onClick: () => { router.push("/dashboard/perfil#medals-title"); } } });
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

  // Prévia local: gravar ou escolher arquivo NÃO envia. Só o botão
  // "Enviar para o professor" manda a gravação.
  const setPending = (file: File | null) => {
    setSpeakingConsent(false);
    setPendingAudio(file);
    setUploadError(null);
    setPendingAudioUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const submitSpeakingAudio = async () => {
    if (!speakingActivity) {
      toast.error("Nenhuma atividade de Speaking vinculada a esta aula.");
      return;
    }
    if (!pendingAudio || savingSpeaking) return;
    if (!speakingConsent) {
      toast.error("Autorize o envio da gravação ao professor antes de enviar.");
      return;
    }
    setSavingSpeaking(true);
    setUploadError(null);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append("activityId", String(speakingActivity.id));
      formData.append("speakingConsent", "1");
      formData.append("audio", pendingAudio);
      if (transcriptText.trim()) formData.append("transcript", transcriptText.trim());
      const payload = await new Promise<any>((resolve, reject) => {
        const request = new XMLHttpRequest();
        uploadRequestRef.current = request;
        request.open("POST", "/api/speaking/attempts");
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onload = () => {
          let body: any = null;
          try { body = JSON.parse(request.responseText); } catch { body = null; }
          if (request.status >= 200 && request.status < 300) resolve(body);
          else reject(new Error(body?.error || "Erro ao salvar gravação."));
        };
        request.onerror = () => reject(new Error("Falha de conexão ao enviar. Sua gravação continua aqui: toque em enviar de novo."));
        request.onabort = () => reject(new Error("Envio cancelado. Sua gravação continua aqui para você decidir."));
        request.send(formData);
      });
      setSpeakingHistory((current) => [payload.attempt, ...current]);
      setSpeakingScore(null);
      setLatestFeedback({ ...payload.attempt, aiScore: null, aiFeedback: "Gravação recebida. Aguardando avaliação do professor.", teacherFeedback: null, teacherAudioFeedbackUrl: null, previousScore: null, improvement: null });
      setSpeakingReview(null);
      setPending(null);
      setRecorderKey((key) => key + 1);
      setTranscriptText("");
      const speakingCelebration = medalCelebrationMessage(payload);
      if (speakingCelebration) toast.success(speakingCelebration, { duration: 20000, action: { label: "Ver medalhas", onClick: () => { router.push("/dashboard/perfil#medals-title"); } } });
      toast.success("Gravação enviada para o professor. Aguardando avaliação.", {
        action: {
          label: "Desfazer",
          onClick: () => {
            void undoSpeakingCompletion();
          },
        },
      });
    } catch (error) {
      // A prévia é mantida para tentar de novo sem regravar.
      const message = error instanceof Error ? error.message : "Erro ao enviar áudio.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setSavingSpeaking(false);
      setUploadProgress(null);
      uploadRequestRef.current = null;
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

  const deleteSpeakingAttempt = async () => {
    if (!attemptToDelete || deletingAttempt) return;
    setDeletingAttempt(true);
    try {
      const response = await fetch(`/api/speaking/attempts?attemptId=${attemptToDelete.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Não foi possível excluir a gravação.");
      setSpeakingHistory((current) => current.filter((item) => item.id !== attemptToDelete.id));
      if (latestFeedback?.id === attemptToDelete.id) setLatestFeedback(null);
      setAttemptToDelete(null);
      toast.success("Gravação excluída.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir a gravação.");
    } finally {
      setDeletingAttempt(false);
    }
  };

  // Renovação de URL assinada expirada sem recarregar a página.
  const renewLessonAudio = async (): Promise<string | null> => {
    const res = await fetch(`/api/lessons/${lessonId}/detail${courseContextQuery}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    const fresh = json.lesson?.audioUrl || json.course?.audioUrl || null;
    if (fresh) {
      setLesson((current) => (current ? { ...current, audioUrl: json.lesson?.audioUrl || current.audioUrl } : current));
      setCourseAudioUrl(json.course?.audioUrl || null);
    }
    return fresh;
  };

  const renewAttemptAudio = async (attemptId: number): Promise<string | null> => {
    if (!speakingActivity) return null;
    const res = await fetch(`/api/speaking/attempts?activityId=${speakingActivity.id}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    const fresh = (json.attempts || []).find((item: SpeakingAttempt) => item.id === attemptId);
    if (fresh) {
      setSpeakingHistory((current) => current.map((item) => (item.id === attemptId ? fresh : item)));
      return fresh.audioResponseUrl || null;
    }
    return null;
  };

  const renewFeedbackAudio = async (): Promise<string | null> => {
    const res = await fetch(`/api/lessons/${lessonId}/detail${courseContextQuery}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    const progress = json.activityProgress?.find((item: any) => item.activityId === speakingActivity?.id);
    return progress?.teacherAudioFeedbackUrl || null;
  };

  const listeningTask = listeningActivity?.metadata?.listening || null;
  const listeningQuestions = listeningTask?.questions || [];
  // Aula-casca: só mostra seção com conteúdo real (nada de caixa preta de
  // vídeo, ESA vazio, materiais 0 ou listening/speaking desabilitados).
  const lessonContent = assessLessonContent({
    title: lesson?.title,
    description: lesson?.description,
    content: lesson?.content,
    videoUrl: lesson?.videoUrl,
    audioUrl: lesson?.audioUrl,
    pedagogy: lesson?.pedagogy,
    activities: lessonActivities,
    materialCount: materials.length,
    courseAudioUrl,
  });
  const displayTitle = lessonDisplayTitle({ title: lesson?.title, order: lesson?.order, moduleTitle });
  const hasListeningAudio = Boolean(lesson?.audioUrl || courseAudioUrl || listeningTask?.ttsText);
  // Speaking aparece sempre (treino livre sem atividade): a seção
  // prática não some em aula sem atividade cadastrada.
  const hasPracticalActivities = true;

  const answerListening = async () => {
    if (!listeningActivity || answeringListening) return;
    setAnsweringListening(true);
    setListeningAnswerError(null);
    try {
      const response = await fetch("/api/listening/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityId: listeningActivity.id, answers: listeningAnswers }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível corrigir as respostas.");
      setListeningGrade(payload);
    } catch (error) {
      setListeningAnswerError(error instanceof Error ? error.message : "Não foi possível corrigir as respostas.");
    } finally {
      setAnsweringListening(false);
    }
  };

  if (invalidRouteId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 text-foreground dark:bg-background">
        <section role="alert" className="surface-card w-full max-w-xl space-y-4 p-6 text-center">
          <h1 className="text-xl font-black">Aula não encontrada</h1>
          <p className="text-base leading-6 text-muted-foreground">Este endereço de aula não existe. Veja os cursos disponíveis e abra a aula pelo curso.</p>
          <Link href="/cursos" className="btn-secondary inline-flex min-h-11 items-center justify-center text-base font-bold">Voltar aos cursos</Link>
        </section>
      </div>
    );
  }

  if (loadingInitial) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
        <Loader2 className="animate-spin text-primary" size={40} />
      </div>
    );
  }

  if (loadError && !lesson) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 text-foreground dark:bg-background">
        <section role="alert" className="surface-card w-full max-w-xl space-y-4 p-6 text-center">
          <h1 className="text-xl font-black">Não foi possível carregar esta aula</h1>
          <p className="text-base leading-6 text-muted-foreground">{loadError}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={() => setReloadKey((key) => key + 1)} className="min-h-11 gap-2 text-base font-bold">
              <RotateCcw size={16} /> Tentar novamente
            </Button>
            <Link href={`/cursos/${courseId}${courseContextQuery}`} className="btn-secondary inline-flex min-h-11 items-center justify-center text-base font-bold">Voltar ao curso</Link>
          </div>
        </section>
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
        {lesson?.videoUrl && (
          <div className="bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center border border-border shadow-lg relative">
            {lesson.videoUrl.includes("youtube.com") || lesson.videoUrl.includes("youtu.be") ? (
              <iframe src={lesson.videoUrl.replace("watch?v=", "embed/")} className="w-full h-full border-0" title={displayTitle} allowFullScreen />
            ) : (
              // Vídeo próprio do curso (MP4 assinado do bucket privado):
              // player nativo leve, sem baixar antes do toque (A14).
              <video src={lesson.videoUrl} controls preload="none" playsInline className="w-full h-full" title={displayTitle} />
            )}
          </div>
        )}

        <section className="surface-card space-y-6 p-5 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
            <div className="min-w-0">
              {lesson?.type && <span className="text-base font-bold uppercase tracking-wider text-primary">{lesson.type}</span>}
              <h1 className="text-2xl font-extrabold text-foreground dark:text-foreground mt-1 break-words">{displayTitle}</h1>
              <p className="text-base text-muted-foreground mt-1">Minhas aulas</p>
            </div>
            <Button onClick={handleToggleComplete} disabled={loadingProgress || !lesson || (lessonContent.isEmpty && !completed)} className={`gap-2 font-bold h-12 px-6 rounded-lg ${completed ? "bg-success-600 hover:bg-success-700 text-white" : ""}`}>
              <CheckCircle2 size={18} />
              {completed ? "Aula Concluída" : "Marcar como Concluída"}
            </Button>
          </div>

          {lessonContent.isEmpty && (
            <div role="status" className="rounded-lg border border-warn-300 bg-warn-50 p-5 text-base leading-6 text-warn-950 dark:border-warn-800 dark:bg-warn-950/35 dark:text-warn-100">
              <p className="font-black">Esta aula ainda está sendo preparada.</p>
              <p className="mt-1">O conteúdo dela ainda não foi publicado pelo professor, então não há vídeo, texto, atividades nem materiais aqui por enquanto — e ela não conta como concluída. Volte ao curso para seguir pelas outras aulas.</p>
            </div>
          )}

          {(lesson?.description || lesson?.content) && (
            <WordLookup onSaveVocabulary={appendVocabularyToNote}>
              {lesson?.description && (
                <div className="space-y-4">
                  <h3 className="font-bold text-lg text-foreground dark:text-foreground">Descrição & Orientações da Aula</h3>
                  <p className="text-muted-foreground dark:text-muted-foreground text-base leading-relaxed whitespace-pre-wrap">
                    {lesson.description}
                  </p>
                </div>
              )}
            </WordLookup>
          )}

          {lesson?.content && (
            <section className="space-y-3" aria-labelledby="lesson-content-title">
              <h2 id="lesson-content-title" className="font-bold text-lg text-foreground dark:text-foreground">Conteúdo da aula</h2>
              <WordLookup compact onSaveVocabulary={appendVocabularyToNote}><div lang="en" className="space-y-3 text-base leading-7 text-foreground dark:text-foreground">
                {lesson.content.split(/\n{2,}/).map((block, index) => {
                  const text = block.trim();
                  if (!text) return null;
                  if (text.startsWith("## ")) return <h3 key={index} className="pt-2 text-lg font-black">{text.slice(3)}</h3>;
                  if (text.startsWith("# ")) return <h3 key={index} className="pt-2 text-xl font-black">{text.slice(2)}</h3>;
                  return <p key={index} className="whitespace-pre-wrap">{text}</p>;
                })}
              </div></WordLookup>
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

          <EsaLessonMap
            lessonId={Number(lessonId)}
            activities={lessonActivities}
            reflectionPrompt={lesson?.reflectionPrompt}
            evidenceConfig={lesson?.evidenceConfig}
            evidenceProvided={{ listening: listeningCompleted, speaking: speakingHistory.length > 0 }}
          />

          <div className="border-t border-border pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-base text-foreground dark:text-foreground">Minhas anotações</h3><span className="text-base font-semibold text-muted-foreground">Salvas por aula</span></div>
            {noteLoadError && !noteDeletedByAdminAt ? (
              <div role="alert" className="space-y-3 rounded-lg border border-warn-200 bg-warn-50 p-4 text-base text-warn-800"><p>{noteLoadError} Sua anotação salva não foi apagada; salvar fica bloqueado até ela carregar, para não sobrescrever.</p><Button onClick={() => setReloadKey((key) => key + 1)} variant="outline" className="min-h-11 gap-2 rounded-lg font-bold">Tentar carregar de novo</Button></div>
            ) : noteDeletedByAdminAt ? (
              <div className="flex items-start gap-2 rounded-lg border border-warn-200 bg-warn-50 p-4 text-base text-warn-800"><ShieldAlert size={18} className="mt-0.5 shrink-0" /><p>Esta anotação foi excluída por um administrador{noteDeletedByAdminEmail ? ` (${noteDeletedByAdminEmail})` : ""} em {new Date(noteDeletedByAdminAt).toLocaleString("pt-BR")}. O conteúdo original não pode mais ser editado.</p></div>
            ) : (
              <><label htmlFor="anotacao-pessoal" className="sr-only">Minha anotação desta aula</label><textarea id="anotacao-pessoal" value={personalNote} onChange={(event) => setPersonalNote(event.target.value)} placeholder="Registre vocabulário, dúvidas e observações importantes..." className="min-h-28 w-full rounded-lg border border-border bg-muted/60 p-4 text-base text-foreground outline-none focus:border-primary" /><div className="flex flex-wrap gap-2"><Button onClick={savePersonalNote} disabled={savingNote || deletingNote} variant="outline" className="gap-2 rounded-lg border-border font-bold">{savingNote && <Loader2 className="animate-spin" size={16} />} Salvar anotação</Button>{personalNote.trim() && <Button onClick={() => setConfirmDeleteNote(true)} disabled={savingNote || deletingNote} variant="destructive" className="gap-2 font-bold">{deletingNote ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />} Excluir anotação</Button>}</div></>
            )}
          </div>

          {materials.length > 0 && (
          <div className="border-t border-border pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-base text-foreground dark:text-foreground">Materiais Complementares da Aula ({materials.length})</h3>
              <span className="text-base font-semibold text-success-600 bg-success-50 px-2.5 py-1 rounded-full">Oficiais</span>
            </div>
            {(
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
          )}

          {readingActivities.length > 0 && (
            <div className="border-t border-border pt-6 space-y-6">
              <h3 className="font-bold text-lg text-foreground dark:text-foreground">Reading — leitura com perguntas</h3>
              {readingActivities.map((activity) => (
                <ReadingPlayer key={activity.id} activityId={activity.id} title={activity.title} reading={activity.reading} />
              ))}
            </div>
          )}

          {hasPracticalActivities && (
          <div className="border-t border-border pt-6 space-y-6">
            <h3 className="font-bold text-lg text-foreground dark:text-foreground">Atividades Práticas ({[listeningActivity && "Listening", speakingActivity ? "Speaking" : "Speaking (treino livre)"].filter(Boolean).join(" & ")})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {listeningActivity && (
              <div className="p-6 rounded-lg bg-primary/5 dark:bg-primary/15 border border-primary/25 dark:border-primary/30 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-base font-bold uppercase tracking-wider text-primary dark:text-brand-200 bg-white dark:bg-black/20 px-3 py-1 rounded-full shadow-xs">Compreensão Auditiva</span><span className="text-base text-muted-foreground dark:text-muted-foreground font-medium">Listening Exercise</span></div>
                <h4 className="font-bold text-foreground dark:text-foreground text-base">Ouça o áudio de referência</h4>
                <p className="text-base text-muted-foreground leading-relaxed">{activityDescriptionText(listeningActivity?.description) || "Pratique a escuta ativa acompanhando o diálogo principal da aula. Você pode ouvir quantas vezes quiser."}</p>
                <ListeningPlayer
                  audioUrl={lesson?.audioUrl || courseAudioUrl}
                  ttsText={listeningTask?.ttsText}
                  title={`Áudio de listening da aula ${lesson?.title || lessonId}`}
                  onRenew={renewLessonAudio}
                />
                {listeningQuestions.length > 0 && (
                  <div className="space-y-4 rounded-lg border border-border bg-card/70 p-4">
                    <p className="text-base font-black text-foreground">Perguntas sobre o áudio</p>
                    {listeningQuestions.map((question, questionIndex) => {
                      const result = listeningGrade?.results.find((item) => item.questionId === question.id);
                      return (
                        <fieldset key={question.id} className="space-y-2">
                          <legend className="text-base font-bold text-foreground">{questionIndex + 1}. {question.prompt}</legend>
                          {question.options.map((option, optionIndex) => (
                            <label key={optionIndex} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground">
                              <input
                                type="radio"
                                name={`listening-${question.id}`}
                                checked={listeningAnswers[question.id] === optionIndex}
                                disabled={Boolean(listeningGrade)}
                                onChange={() => setListeningAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                                className="h-5 w-5 shrink-0"
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                          {result && (
                            <p role="status" className={`text-base font-semibold leading-6 ${result.correct ? "text-success-700 dark:text-success-300" : "text-warn-800 dark:text-warn-200"}`}>
                              {result.correct ? "Correto." : `Não foi dessa vez. Resposta certa: ${question.options[result.correctIndex]}.`}
                              {result.explanation ? ` ${result.explanation}` : ""}
                            </p>
                          )}
                        </fieldset>
                      );
                    })}
                    {!listeningGrade ? (
                      <Button
                        onClick={() => void answerListening()}
                        disabled={answeringListening || listeningQuestions.some((question) => listeningAnswers[question.id] === undefined)}
                        className="min-h-11 w-full gap-2 rounded-lg text-base font-bold"
                      >
                        {answeringListening ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                        Conferir respostas
                      </Button>
                    ) : (
                      <div className="space-y-3">
                        <p role="status" className="text-base font-black text-foreground">
                          Você acertou {listeningGrade.correctCount} de {listeningGrade.total}.
                        </p>
                        {listeningGrade.transcript && (
                          <div className="rounded-lg border border-border bg-muted/50 p-3">
                            <p className="text-base font-black text-foreground">Transcrição do áudio</p>
                            <p className="mt-1 whitespace-pre-wrap text-base leading-6 text-muted-foreground">{listeningGrade.transcript}</p>
                          </div>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => { setListeningGrade(null); setListeningAnswers({}); }}
                          className="min-h-11 w-full gap-2 rounded-lg text-base font-bold"
                        >
                          <RotateCcw size={16} /> Ouvir e responder de novo
                        </Button>
                      </div>
                    )}
                    {listeningAnswerError && <p role="alert" className="text-base font-semibold text-warn-800 dark:text-warn-200">{listeningAnswerError}</p>}
                    {!listeningGrade && listeningTask?.hasTranscript && (
                      <p className="text-base text-muted-foreground">A transcrição aparece depois que você responder.</p>
                    )}
                  </div>
                )}
                <Button
                  onClick={() => void updateListeningProgress(!listeningCompleted)}
                  disabled={savingListening || !listeningActivity || (!listeningCompleted && !hasListeningAudio) || (!listeningCompleted && listeningQuestions.length > 0 && !listeningGrade)}
                  className={`min-h-11 w-full gap-2 rounded-lg font-bold text-base ${listeningCompleted ? "bg-success-600 hover:bg-success-700 text-white" : ""}`}
                  aria-pressed={listeningCompleted}
                >
                  {savingListening ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  {listeningCompleted ? "Desfazer conclusão do Listening" : "Marcar Listening como Concluído"}
                </Button>
                {!listeningCompleted && listeningQuestions.length > 0 && !listeningGrade && (
                  <p className="text-base text-muted-foreground">Responda às perguntas para liberar a conclusão.</p>
                )}
                {!hasListeningAudio && !listeningCompleted && (
                  <p className="text-base text-muted-foreground">O áudio desta atividade ainda não foi vinculado pelo professor.</p>
                )}
              </div>
              )}

              <div className="p-6 rounded-lg bg-brand-50 dark:bg-primary/15 border border-brand-100 dark:border-primary/30 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-base font-bold uppercase tracking-wider text-brand-600 dark:text-brand-200 bg-white dark:bg-black/20 px-3 py-1 rounded-full shadow-xs">Prática de Pronúncia</span><span className="text-base text-success-600 font-bold bg-success-50 px-2 py-0.5 rounded-full">{speakingActivity ? "Speaking Ativo" : "Treino livre"}</span></div>
                <h4 className="font-bold text-foreground dark:text-foreground text-base">Grave sua voz e acompanhe suas tentativas</h4>
                <p className="text-base text-muted-foreground leading-relaxed">{speakingActivity ? speakingActivity.title : "Esta aula ainda não tem atividade de Speaking cadastrada. Você pode gravar em treino livre: ouvir a prévia e regravar quantas vezes quiser. Sem atividade, a gravação não é enviada nem salva; quando o professor cadastrar a atividade, o envio aparece aqui."}</p>
                {activityDescriptionText(speakingActivity?.description) && (
                  <div className="rounded-lg border border-border bg-card/70 p-3">
                    <p className="text-base font-black uppercase tracking-wider text-muted-foreground">Orientação / frase-alvo</p>
                    <p className="mt-1 whitespace-pre-wrap text-base font-semibold leading-6 text-foreground">{activityDescriptionText(speakingActivity?.description)}</p>
                  </div>
                )}
                <div className="pt-2 space-y-3">
                  {speakingReview && (
                    <div className="rounded-xl border border-warn-300 bg-warn-50 p-4 text-base text-warn-950 dark:border-warn-800 dark:bg-warn-950/35 dark:text-warn-100" role="status">
                      <div className="flex items-center gap-2 font-bold"><RotateCcw size={17} className="text-warn-700 dark:text-warn-300" /> Nova tentativa orientada</div>
                      <p className="mt-2 text-base leading-6">{speakingReview.feedback || "Seu professor solicitou uma nova tentativa. Revise a orientação recebida e grave uma resposta atualizada."}</p>
                      {speakingReview.audioUrl && <div className="mt-3"><SignedAudio src={speakingReview.audioUrl} label="Orientação em áudio do professor" onRenew={renewFeedbackAudio} /></div>}
                      <p className="mt-2 text-base font-semibold">Sua tentativa anterior e a devolutiva continuam preservadas no histórico.</p>
                    </div>
                  )}
                  <AudioRecorder
                    key={recorderKey}
                    disabled={savingSpeaking}
                    onFileChange={setPending}
                    recordLabel={!speakingActivity ? "Gravar treino livre" : speakingReview ? "Gravar nova tentativa orientada" : speakingHistory.length > 0 ? "Gravar nova tentativa" : "Gravar tentativa"}
                    notice={speakingActivity ? "Antes de gravar: ao enviar, sua gravação vai para o professor ouvir e avaliar (só ele e a administração autorizada têm acesso, por link temporário). Você ouve a prévia e pode regravar ou descartar antes de enviar; depois de enviada, pode excluir no histórico abaixo. Gravação de até 3 minutos." : "Treino livre: grave, ouça a prévia e regrave quantas vezes quiser. Sem atividade de Speaking nesta aula, nada é enviado nem salvo. Gravação de até 3 minutos."}
                  />
                  <label htmlFor="speaking-arquivo" className="block rounded-lg border border-dashed border-brand-100 bg-card/70 p-3 text-base text-muted-foreground">Ou escolha um arquivo de áudio (WebM, OGG, MP3, WAV ou MP4)
                    <input id="speaking-arquivo" type="file" accept="audio/webm,audio/ogg,audio/mpeg,audio/wav,audio/mp4,.webm,.ogg,.mp3,.wav,.mp4,.m4a" disabled={savingSpeaking} onChange={(e) => { const f = e.target.files?.[0]; if (f) setPending(f); e.currentTarget.value = ""; }} className="mt-2 block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-2.5 file:text-base file:font-bold file:text-white" />
                  </label>
                  {pendingAudio && pendingAudioUrl && (
                    <div className="space-y-3 rounded-lg border border-border bg-card/70 p-3">
                      <p className="break-all text-base font-bold text-foreground">Pronto para enviar: {pendingAudio.name}</p>
                      <audio controls src={pendingAudioUrl} className="min-h-11 w-full" aria-label="Prévia do áudio escolhido" />
                      <label htmlFor="speaking-transcricao" className="block text-base font-bold text-foreground">
                        Escreva o que você disse (opcional)
                        <textarea
                          id="speaking-transcricao"
                          value={transcriptText}
                          onChange={(event) => setTranscriptText(event.target.value.slice(0, 5000))}
                          rows={2}
                          placeholder="Ex.: Hello, my name is…"
                          className="mt-2 w-full rounded-lg border border-border bg-background p-3 text-base font-normal text-foreground"
                        />
                      </label>
                      {uploadProgress !== null && (
                        <div>
                          <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress} aria-label="Progresso do envio">
                            <div className="h-full rounded-full bg-[#B5121B] transition-[width]" style={{ width: `${uploadProgress}%` }} />
                          </div>
                          <p aria-live="polite" className="mt-1 text-base font-semibold text-foreground">Enviando… {uploadProgress}%</p>
                        </div>
                      )}
                      {uploadError && <p role="alert" className="text-base font-semibold leading-6 text-warn-800 dark:text-warn-200">{uploadError}</p>}
                      {speakingActivity && (
                        <label htmlFor="speaking-consent" className="flex min-h-11 items-start gap-3 text-base font-semibold leading-6 text-foreground">
                          <input id="speaking-consent" type="checkbox" checked={speakingConsent} onChange={(event) => setSpeakingConsent(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
                          <span>Autorizo enviar esta gravação ao professor para avaliação. Se o aluno é menor de 18 anos, este envio tem autorização do responsável legal.</span>
                        </label>
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {speakingActivity ? (
                        <Button disabled={savingSpeaking || !speakingConsent} onClick={() => void submitSpeakingAudio()} className="min-h-11 flex-1 gap-2 rounded-lg bg-[#B5121B] text-base font-black text-white hover:bg-[#8F0E15]">
                          {savingSpeaking ? <><Loader2 size={16} className="animate-spin" /> Enviando…</> : "Enviar para o professor"}
                        </Button>
                        ) : (
                        <p role="status" className="flex min-h-11 flex-1 items-center rounded-lg border border-border bg-muted/50 px-4 py-2.5 text-base font-semibold leading-6 text-foreground">Treino livre: sem atividade de Speaking nesta aula, esta gravação não é enviada nem salva.</p>
                        )}
                        {savingSpeaking ? (
                          <Button variant="outline" onClick={() => uploadRequestRef.current?.abort()} className="min-h-11 flex-1 rounded-lg text-base font-bold">Cancelar envio</Button>
                        ) : (
                          <Button variant="outline" onClick={() => { setPending(null); setRecorderKey((key) => key + 1); }} className="min-h-11 flex-1 rounded-lg text-base font-bold">Descartar</Button>
                        )}
                      </div>
                    </div>
                  )}

                  {latestFeedback && (
                    <div className="space-y-2 rounded-xl border border-brand-100 bg-white p-4 dark:border-primary/30 dark:bg-black/20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-base font-bold text-brand-700 dark:text-brand-200">Resultado da tentativa</span>
                        <span className="rounded bg-success-100 px-2 py-0.5 text-base font-extrabold text-success-800">
                          {speakingScore !== null ? `Nota: ${speakingScore}/100` : latestFeedback.teacherFeedback ? "Feedback sem nota" : "Aguardando nota"}
                        </span>
                      </div>
                      <p className="flex items-start gap-2 text-base font-semibold text-primary"><MessageSquare size={16} className="mt-1 shrink-0" /><span>{latestFeedback.teacherFeedback || "Gravação recebida. Aguardando avaliação do professor."}</span></p>
                      {latestFeedback.teacherAudioFeedbackUrl && <SignedAudio src={latestFeedback.teacherAudioFeedbackUrl} label="Feedback em áudio do professor" onRenew={renewFeedbackAudio} />}
                    </div>
                  )}

                  {speakingHistory.length > 0 && (
                    <div className="border-t border-brand-50 pt-2">
                      <p className="mb-2 text-base font-bold text-foreground">Histórico ({speakingHistory.length})</p>
                      <div className="space-y-2">
                        {speakingHistory.map((item, index) => (
                          <div key={item.id} className="space-y-2 rounded-lg border border-brand-50 bg-white p-3 text-base dark:border-primary/30 dark:bg-black/20">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">Tentativa #{item.attemptNumber}</span>
                              <span className="font-bold text-brand-600 dark:text-brand-200">
                                {index === 0 ? (speakingScore !== null ? `Nota: ${speakingScore}/100` : item.teacherFeedback ? "Feedback sem nota" : "Aguardando nota") : "Tentativa anterior"}
                              </span>
                            </div>
                            {item.audioResponseUrl && <SignedAudio src={item.audioResponseUrl} label={`Gravação da tentativa ${item.attemptNumber}`} onRenew={() => renewAttemptAudio(item.id)} />}
                            {item.teacherFeedback && <p className="whitespace-pre-wrap text-base leading-6 text-muted-foreground">{item.teacherFeedback}</p>}
                            <Button variant="outline" onClick={() => setAttemptToDelete(item)} className="min-h-11 gap-2 rounded-lg text-base font-bold">
                              <Trash2 size={16} /> Excluir esta gravação
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          )}
          {writingActivity && (
            <div className="border-t border-border pt-6">
              <WritingEditor activityId={writingActivity.id} title={writingActivity.title} description={writingActivity.description} />
            </div>
          )}
          <nav className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between" aria-label="Navegação entre aulas">
            {navigation.previous ? <Link href={`/cursos/${courseId}/aulas/${navigation.previous.id}${courseContextQuery}`} className="btn-secondary inline-flex min-h-12 items-center justify-center break-words text-center">← Aula anterior: {navigation.previous.title}</Link> : <span />}
            {navigation.next && <Link href={`/cursos/${courseId}/aulas/${navigation.next.id}${courseContextQuery}`} className="btn-primary inline-flex min-h-12 items-center justify-center break-words text-center">Próxima aula: {navigation.next.title} →</Link>}
          </nav>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(attemptToDelete)}
        title="Excluir esta gravação?"
        description="O áudio será apagado do armazenamento e sai do seu histórico. Se era a tentativa avaliada, a nota e o feedback dela também saem. Isso não pode ser desfeito."
        busy={deletingAttempt}
        onCancel={() => { if (!deletingAttempt) setAttemptToDelete(null); }}
        onConfirm={() => void deleteSpeakingAttempt()}
      />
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
