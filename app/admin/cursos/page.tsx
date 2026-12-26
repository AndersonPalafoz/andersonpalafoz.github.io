"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Edit2, Trash2, ArrowLeft, Loader2, BookOpen, Layers, User, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { describeHttpError, type HttpErrorDescription } from "@/lib/error-codes";
import { COURSE_TYPE_OPTIONS, getCourseTypeDefinition, getSyncModalityLabel, validateCourseTypeFields, type SyncModality } from "@/lib/course-types";
import { getCourseOffers } from "@/lib/course-offer-client";
import { COURSE_CONTEXTS } from "@/lib/course-contexts";
import { COURSE_PURPOSE_OPTIONS, ESP_AREAS, getEspAreaLabel, validateCoursePurposeFields } from "@/lib/course-purposes";
import { useModalA11y } from "@/components/use-modal-a11y";
import type { CourseOffer } from "@/lib/course-offer-types";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ExcusedPolicySelect } from "@/components/excused-policy-select";
import type { ExcusedAttendancePolicy } from "@/lib/attendance-rule";

interface Course {
  id: number;
  title: string;
  level: string;
  category?: string | null;
  modules: number;
  instructor?: string | null;
  description: string | null;
  googleDriveLinks?: string | null;
  courseType?: number;
  contextId?: string | null;
  suggestedContextId?: string | null;
  modality?: string | null;
  isFree?: boolean;
  price?: number | string | null;
  status?: "draft" | "published" | "archived" | string | null;
  founderPrice?: number | string | null;
  billingPeriod?: string | null;
  minStudents?: number | null;
  maxStudents?: number | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  videoUrl?: string | null;
  classDays?: string | null;
  classTime?: string | null;
  workloadHours?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  maxAbsencePercent?: number | null;
  excusedAttendancePolicy?: ExcusedAttendancePolicy;
  externalRedirectUrl?: string | null;
  syncModality?: SyncModality;
  hasUnits?: boolean;
  unitCount?: number | null;
  gradingScope?: "course" | "unit" | string;
  passingAverage?: string | number;
  unitPassingAverages?: string | null;
  purpose?: string | null;
  espArea?: string | null;
  targetOutcome?: string | null;
  syllabus?: {
    summary?: string;
    generalObjectives?: string[];
    expectedOutcome?: string;
    methodology?: string;
    assessment?: string;
    references?: string[];
    version?: number;
  } | null;
}

export default function AdminCursos() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [offers, setOffers] = useState<CourseOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<HttpErrorDescription | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverRemovalPending, setCoverRemovalPending] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [purposeFilter, setPurposeFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  // Referências/versão do plano de curso não têm campo no formulário:
  // guardar os valores atuais para a edição não apagá-los ao salvar.
  const [preservedSyllabus, setPreservedSyllabus] = useState<{ references?: string[]; version?: number } | null>(null);
  const [activeTab, setActiveTab] = useState<"courses" | "trash">("courses");
  const [trashCategoryFilter, setTrashCategoryFilter] = useState<string>("all");
  const [trashCourses, setTrashCourses] = useState<Course[]>([]);
  const [loadingTrash, setLoadingTrash] = useState(false);
  const [trashError, setTrashError] = useState<string | null>(null);
  const [selectedTrashIds, setSelectedTrashIds] = useState<number[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    level: "A1",
    category: "",
    modules: 4,
    instructor: "Anderson Palafoz",
    modality: "individual",
    isFree: true,
    price: 0,
    status: "draft" as "draft" | "published" | "archived",
    founderPrice: 0,
    billingPeriod: "",
    minStudents: 0,
    maxStudents: 0,
    description: "",
    imageUrl: "",
    audioUrl: "",
    videoUrl: "",
    googleDriveLinks: "",
    classDays: "Segundas e Quartas",
    classTime: "19:00 - 20:30",
    workloadHours: 40,
    startDate: "",
    endDate: "",
    maxAbsencePercent: 25,
    excusedAttendancePolicy: "absence" as ExcusedAttendancePolicy,
    hasUnits: false,
    unitCount: 1,
    gradingScope: "course" as "course" | "unit",
    passingAverage: 5,
    unitPassingAverages: null as string | null,
    courseType: 1,
    contextId: "" as string,
    externalRedirectUrl: "",
    syncModality: "none" as SyncModality,
    purpose: "",
    espArea: "",
    targetOutcome: "",
    planSummary: "",
    planObjectives: "",
    planMethodology: "",
    planAssessment: "",
  });

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/courses", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const details = describeHttpError(response.status, data.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }
      setCourses(Array.isArray(data) ? data : data.courses || []);
      setError(null);
      setErrorDetails(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  const fetchTrash = async () => {
    try {
      setLoadingTrash(true);
      const response = await fetch("/api/admin/courses?mode=trash", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const details = describeHttpError(response.status, data.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }
      setTrashCourses(Array.isArray(data) ? data : []);
      setTrashError(null);
    } catch (err) {
      // Erro de carga não é lixeira vazia: contador vira "—" e a aba
      // mostra o erro com "Tentar novamente".
      setTrashError(err instanceof Error ? err.message : "Não foi possível carregar a lixeira de cursos.");
    } finally {
      setLoadingTrash(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void fetchCourses();
      void fetchTrash();
      void getCourseOffers().then(setOffers).catch((error) => console.warn("Não foi possível carregar o resumo de ofertas do catálogo.", error)).finally(() => setOffersLoading(false));
    });
  }, []);

  const handleRestore = async (id: number) => {
    try {
      const response = await fetch(`/api/admin/courses?id=${id}&restore=true`, { method: "DELETE" });
      if (!response.ok) throw new Error("Falha ao restaurar curso.");
      toast.success("Curso restaurado com sucesso!");
      fetchCourses();
      fetchTrash();
      window.dispatchEvent(new Event("trash-updated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao restaurar.");
    }
  };

  const [pendingBatchAction, setPendingBatchAction] = useState<"restore" | "permanent_delete" | null>(null);
  const handleBatchAction = async (action: "restore" | "permanent_delete") => {
    if (selectedTrashIds.length === 0) return;
    try {
      setBatchLoading(true);
      const res = await fetch("/api/admin/courses/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedTrashIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na operação em lote.");
      toast.success(`Operação em lote realizada com sucesso em ${selectedTrashIds.length} curso(s)!`);
      setSelectedTrashIds([]);
      fetchCourses();
      fetchTrash();
      window.dispatchEvent(new Event("trash-updated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro na operação em lote.");
    } finally {
      setBatchLoading(false);
    }
  };

  const handlePermanentDelete = async (id: number) => {
    try {
      setDeletingCourse(true);
      const response = await fetch(`/api/admin/courses?id=${id}&permanent=true`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao excluir permanentemente.");
      }
      toast.success("Curso excluído permanentemente do sistema.");
      setTrashCourseToPermanentDelete(null);
      fetchTrash();
      window.dispatchEvent(new Event("trash-updated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setDeletingCourse(false);
    }
  };

  const offersByCourse = useMemo(() => offers.reduce<Record<number, CourseOffer[]>>((accumulator, offer) => {
    (accumulator[offer.courseId] ||= []).push(offer);
    return accumulator;
  }, {}), [offers]);

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase("pt-BR");
    return courses.filter((course) => {
      const matchesLevel = levelFilter === "all" || course.level === levelFilter;
      if (!matchesLevel) return false;

      const matchesType = typeFilter === "all" || Number(course.courseType ?? 1) === Number(typeFilter);
      if (!matchesType) return false;

      const matchesModality = modalityFilter === "all" || (course.syncModality || "none") === modalityFilter;
      if (!matchesModality) return false;

      const matchesPurpose =
        purposeFilter === "all" ||
        (purposeFilter === "nao_classificado" ? !course.purpose : course.purpose === purposeFilter);
      if (!matchesPurpose) return false;

      if (!query) return true;
      return [course.title, course.category, course.instructor, course.description]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("pt-BR").includes(query));
    });
  }, [courses, levelFilter, typeFilter, modalityFilter, purposeFilter, searchTerm]);

  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  // Contagens devolvidas pelo servidor (409) quando o curso tem aluno:
  // o modal mostra o impacto e só então libera o "mover mesmo assim".
  const [deleteImpact, setDeleteImpact] = useState<{ activeEnrollments: number; completedEnrollments: number; fulfilledPurchases: number; manualGrants: number; certificates: number } | null>(null);
  const [trashCourseToPermanentDelete, setTrashCourseToPermanentDelete] = useState<Course | null>(null);
  const [showEmptyTrashModal, setShowEmptyTrashModal] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(false);
  const coverModalRef = useModalA11y(coverRemovalPending, () => setCoverRemovalPending(false));
  const deleteCourseModalRef = useModalA11y(courseToDelete !== null, () => { if (!deletingCourse) setCourseToDelete(null); });
  const emptyTrashModalRef = useModalA11y(showEmptyTrashModal, () => { if (!batchLoading) setShowEmptyTrashModal(false); });
  const trashDeleteModalRef = useModalA11y(trashCourseToPermanentDelete !== null, () => { if (!deletingCourse) setTrashCourseToPermanentDelete(null); });

  const handleEmptyTrash = async () => {
    try {
      setBatchLoading(true);
      const res = await fetch("/api/admin/courses/empty-trash", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao esvaziar lixeira.");
      toast.success(`Lixeira esvaziada: ${json.count || 0} curso(s) excluído(s).${Array.isArray(json.skipped) && json.skipped.length > 0 ? ` ${json.skipped.length} curso(s) com matrícula/compra/certificado foram mantidos na lixeira.` : ""}`);
      setShowEmptyTrashModal(false);
      setSelectedTrashIds([]);
      fetchCourses();
      fetchTrash();
      window.dispatchEvent(new Event("trash-updated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao esvaziar lixeira.");
    } finally {
      setBatchLoading(false);
    }
  };

  const confirmDeleteCourse = async (confirmImpact = false) => {
    if (!courseToDelete) return;
    try {
      setDeletingCourse(true);
      const response = await fetch(`/api/admin/courses?id=${courseToDelete.id}${confirmImpact ? "&confirmImpact=true" : ""}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.code === "COURSE_TRASH_CONFIRM_IMPACT" && data.impact) {
          // Não é erro final: mostra as contagens no modal e espera a
          // confirmação reforçada ("Mover mesmo assim").
          setDeleteImpact(data.impact);
          return;
        }
        const details = describeHttpError(response.status, data.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }
      setDeleteImpact(null);
      const deletedId = courseToDelete.id;
      setCourses(courses.filter((c) => c.id !== deletedId));
      setErrorDetails(null);
      setCourseToDelete(null);
      fetchCourses();
      fetchTrash();
      window.dispatchEvent(new Event("trash-updated"));

      toast("Curso movido para a lixeira.", {
        description: "Você pode restaurar o curso imediatamente se foi um engano.",
        action: {
          label: "Desfazer",
          onClick: async () => {
            try {
              const res = await fetch(`/api/admin/courses?id=${deletedId}&restore=true`, { method: "DELETE" });
              if (res.ok) {
                toast.success("Ação desfeita! Curso restaurado com sucesso.");
                fetchCourses();
                fetchTrash();
                window.dispatchEvent(new Event("trash-updated"));
              } else {
                toast.error("Falha ao desfazer.");
              }
            } catch (e) {
              toast.error("Erro ao desfazer ação.");
            }
          },
        },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir curso.");
    } finally {
      setDeletingCourse(false);
    }
  };

  const handleEdit = (course: any) => {
    setEditingId(course.id);
    setPreservedSyllabus(
      course.syllabus?.references?.length || course.syllabus?.version
        ? { references: course.syllabus.references, version: course.syllabus.version }
        : null,
    );
    setFormData({
      title: course.title,
      level: course.level || "A1",
      category: course.category || "",
      modules: course.modules || 1,
      instructor: course.instructor || "Anderson Palafoz",
      modality: course.modality || "individual",
      isFree: course.isFree ?? true,
      price: Number(course.price ?? 0),
      status: (course.status === "published" || course.status === "archived" ? course.status : "draft") as "draft" | "published" | "archived",
      founderPrice: Number(course.founderPrice ?? 0),
      billingPeriod: course.billingPeriod || "",
      minStudents: course.minStudents ?? 0,
      maxStudents: course.maxStudents ?? 0,
      description: course.description || "",
      imageUrl: course.imageUrl || "",
      audioUrl: course.audioUrl || "",
      videoUrl: course.videoUrl || "",
      googleDriveLinks: course.googleDriveLinks || "",
      // Agenda nula continua nula: não inventar dias/horário padrão ao
      // abrir a edição (o padrão só vale para curso novo).
      classDays: course.classDays ?? "",
      classTime: course.classTime ?? "",
      workloadHours: course.workloadHours || 40,
      startDate: course.startDate || "",
      endDate: course.endDate || "",
      maxAbsencePercent: course.maxAbsencePercent ?? 25,
      excusedAttendancePolicy: course.excusedAttendancePolicy ?? "absence",
      hasUnits: Boolean(course.hasUnits),
      unitCount: course.unitCount ?? 1,
      gradingScope: course.gradingScope === "unit" ? "unit" : "course",
      passingAverage: Number(course.passingAverage) || 5,
      unitPassingAverages: course.unitPassingAverages || null,
      courseType: course.courseType ?? 1,
      contextId: course.contextId || "",
      externalRedirectUrl: course.externalRedirectUrl || "",
      syncModality: course.syncModality || "none",
      purpose: course.purpose || "",
      espArea: course.espArea || "",
      targetOutcome: course.targetOutcome || "",
      planSummary: course.syllabus?.summary || "",
      planObjectives: (course.syllabus?.generalObjectives || []).join("\n"),
      planMethodology: course.syllabus?.methodology || "",
      planAssessment: course.syllabus?.assessment || "",
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCoverUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const payload = new FormData();
    payload.append("file", file);
    payload.append("context", "course-cover");
    try {
      setUploadingCover(true);
      const response = await fetch("/api/upload", { method: "POST", body: payload });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao enviar capa");
      setFormData((current) => ({ ...current, imageUrl: data.url }));
      toast.success("Capa enviada com sucesso.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a capa.");
    } finally {
      setUploadingCover(false);
    }
  };

  const confirmCoverRemoval = () => {
    setFormData((current) => ({ ...current, imageUrl: "" }));
    setCoverRemovalPending(false);
    toast.success("Capa removida do formulário. Salve o curso para confirmar.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.level) {
      toast.error("Preencha o título e o nível do curso.");
      return;
    }

    const courseTypeError = validateCourseTypeFields(formData);
    if (courseTypeError) {
      toast.error(courseTypeError);
      return;
    }
    const purposeError = validateCoursePurposeFields({
      purpose: formData.purpose || null,
      espArea: formData.espArea || null,
    });
    if (purposeError) {
      toast.error(purposeError);
      return;
    }
    if (!formData.isFree && !(Number(formData.price) > 0)) {
      toast.error("Curso pago precisa de preço maior que zero. Informe o preço ou marque o curso como gratuito.");
      return;
    }
    const { planSummary, planObjectives, planMethodology, planAssessment, ...courseForm } = formData;
    const syllabusFields = {
      ...(planSummary.trim() ? { summary: planSummary.trim() } : {}),
      ...(planObjectives.trim()
        ? { generalObjectives: planObjectives.split("\n").map((line) => line.trim()).filter(Boolean) }
        : {}),
      ...(formData.targetOutcome.trim() ? { expectedOutcome: formData.targetOutcome.trim() } : {}),
      ...(planMethodology.trim() ? { methodology: planMethodology.trim() } : {}),
      ...(planAssessment.trim() ? { assessment: planAssessment.trim() } : {}),
      // Sem campo no formulário: preserva referências/versão atuais.
      ...(editingId && preservedSyllabus?.references?.length ? { references: preservedSyllabus.references } : {}),
      ...(editingId && preservedSyllabus?.version ? { version: preservedSyllabus.version } : {}),
    };
    const syllabus = Object.keys(syllabusFields).length > 0 ? syllabusFields : null;
    const coursePayload = {
      ...courseForm,
      founderPrice: formData.founderPrice > 0 ? formData.founderPrice : null,
      billingPeriod: formData.billingPeriod === "month" || formData.billingPeriod === "one_time" ? formData.billingPeriod : null,
      minStudents: formData.minStudents > 0 ? formData.minStudents : null,
      maxStudents: formData.maxStudents > 0 ? formData.maxStudents : null,
      // Agenda vazia grava nulo, nunca um padrão inventado.
      classDays: formData.classDays.trim() || null,
      classTime: formData.classTime.trim() || null,
      purpose: formData.purpose || null,
      espArea: formData.purpose === "fins_especificos" ? formData.espArea || null : null,
      targetOutcome: formData.targetOutcome.trim() || null,
      syllabus,
    };

    try {
      setSaving(true);
      if (editingId) {
        const response = await fetch("/api/admin/courses", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingId, ...coursePayload, contextId: formData.contextId || null }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const details = describeHttpError(response.status, data.error);
          setErrorDetails(details);
          throw new Error(details.message);
        }
        const [updated] = Array.isArray(data) ? data : [data.course || data];
        setCourses(courses.map((c) => (c.id === editingId ? updated : c)));
        setEditingId(null);
        setPreservedSyllabus(null);
        toast.success("Curso atualizado com sucesso.");
        setShowForm(false);
        setFormData({
          title: "",
          level: "A1",
          category: "",
          modules: 4,
          instructor: "Anderson Palafoz",
          modality: "individual",
          isFree: true,
          price: 0,
          status: "draft" as "draft" | "published" | "archived",
          founderPrice: 0,
          billingPeriod: "",
          minStudents: 0,
          maxStudents: 0,
          description: "",
          imageUrl: "",
          audioUrl: "",
          videoUrl: "",
          googleDriveLinks: "",
          classDays: "Segundas e Quartas",
          classTime: "19:00 - 20:30",
          workloadHours: 40,
          startDate: "",
          endDate: "",
          maxAbsencePercent: 25,
          excusedAttendancePolicy: "absence" as ExcusedAttendancePolicy,
          hasUnits: false,
          unitCount: 1,
          gradingScope: "course" as "course" | "unit",
          passingAverage: 5,
          unitPassingAverages: null,
          courseType: 1,
          contextId: "",
          externalRedirectUrl: "",
          syncModality: "none" as SyncModality,
          purpose: "",
          espArea: "",
          targetOutcome: "",
          planSummary: "",
          planObjectives: "",
          planMethodology: "",
          planAssessment: "",
        });
      } else {
        const response = await fetch("/api/admin/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...coursePayload, contextId: formData.contextId || null }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const details = describeHttpError(response.status, data.error);
          setErrorDetails(details);
          throw new Error(details.message);
        }
        const [created] = Array.isArray(data) ? data : [data.course || data];
        const newCourseId = created.id;
        setCourses([...courses, created]);
        setErrorDetails(null);
        toast.success("Curso criado. Redirecionando para estruturar os módulos...");
        router.push(`/admin/cursos/${newCourseId}/modulos`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar curso.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card text-card-foreground p-5 sm:p-8 rounded-lg shadow-sm border border-border">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
                <ArrowLeft size={16} /> Voltar ao Painel Admin
              </Link>
              <Link href="/admin/cursos/audit" className="inline-flex min-h-11 items-center rounded-lg border border-border bg-muted px-3 py-2 text-xs font-bold text-foreground transition hover:bg-muted/80">
                Ver Registro de Atividades (Auditoria)
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <BookOpen className="text-primary" size={32} />
              Cursos
            </h1>
            <p className="text-muted-foreground mt-1">
              Eu crio, edito e estruturo meus cursos de inglês com níveis CEFR (A1-C2), módulos e ementa detalhada.
            </p>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              setEditingId(null);
              setPreservedSyllabus(null);
              setFormData({
                title: "",
                level: "A1",
                category: "",
                modules: 4,
                instructor: "Anderson Palafoz",
                modality: "individual",
                isFree: true,
                price: 0,
                status: "draft" as "draft" | "published" | "archived",
                founderPrice: 0,
                billingPeriod: "",
                minStudents: 0,
                maxStudents: 0,
                description: "",
                imageUrl: "",
                audioUrl: "",
                videoUrl: "",
                googleDriveLinks: "",
                classDays: "Segundas e Quartas",
                classTime: "19:00 - 20:30",
                workloadHours: 40,
                startDate: "",
                endDate: "",
                maxAbsencePercent: 25,
                excusedAttendancePolicy: "absence" as ExcusedAttendancePolicy,
                hasUnits: false,
                unitCount: 1,
                gradingScope: "course" as "course" | "unit",
                passingAverage: 5,
                unitPassingAverages: null,
                courseType: 1,
                contextId: "",
                externalRedirectUrl: "",
                syncModality: "none" as SyncModality,
                purpose: "",
                espArea: "",
                targetOutcome: "",
                planSummary: "",
                planObjectives: "",
                planMethodology: "",
                planAssessment: "",
              });
            }}
            className="flex items-center justify-center gap-2 bg-primary hover:bg-[#8F0E15] text-white px-6 py-3 rounded-lg font-bold transition-all shadow-sm"
          >
            <Plus size={20} />
            {showForm ? "Fechar Formulário" : "Novo Curso Completo"}
          </button>
        </div>

        {errorDetails && (
          <div role="alert" aria-live="assertive" className="rounded-lg border border-brand-300 bg-primary/5 p-5 text-brand-950 shadow-sm dark:border-brand-900 dark:bg-primary/15 dark:text-brand-100">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-black">{errorDetails.title}</p>
                <p className="mt-1 text-sm">{errorDetails.message}</p>
                <p className="mt-2 text-xs font-semibold">{errorDetails.actionHint}</p>
              </div>
              <button type="button" onClick={() => void fetchCourses()} className="rounded-lg border border-brand-300 px-3 py-2 text-xs font-bold hover:bg-primary/10 dark:border-brand-800 dark:hover:bg-brand-900/40">Tentar novamente</button>
            </div>
          </div>
        )}

        {/* Formulário Completo de Curso */}
        {showForm && (
          <div className="bg-card text-card-foreground rounded-lg border border-border shadow-sm p-5 transition-all animate-fadeIn sm:p-8">
            <h2 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2">
              <BookOpen size={20} className="text-primary" />
              {editingId ? "Editar Curso" : "Cadastrar Novo Curso & Estruturar Módulos"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-3">
                <div className="rounded-lg bg-card px-3 py-2 text-xs font-black text-foreground shadow-sm"><span className="mr-2 text-primary">01</span>Identidade e acesso</div>
                <div className="rounded-lg px-3 py-2 text-xs font-bold text-muted-foreground"><span className="mr-2">02</span>Calendário e frequência</div>
                <div className="rounded-lg px-3 py-2 text-xs font-bold text-muted-foreground"><span className="mr-2">03</span>Conteúdo e publicação</div>
              </div>
              <details open className="group rounded-lg border border-border/70 bg-background/45">
                <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 py-3 text-sm font-black text-foreground marker:hidden">01. Identidade, acesso e oferta <span className="ml-1 text-xs font-normal text-muted-foreground">Toque para recolher</span></summary>
                <div className="grid grid-cols-1 gap-6 border-t border-border/70 p-4 sm:p-5 md:grid-cols-2">
                <div>
                  <label htmlFor="curso-titulo" className="block text-sm font-semibold text-foreground mb-2">Título do Curso *</label>
                  <input
                    type="text"
                    required
                    id="curso-titulo" value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Ex: Inglês Instrumental para Iniciantes (A1)"
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="curso-nivel" className="block text-sm font-semibold text-foreground mb-2">Nível CEFR *</label>
                  <select
                    id="curso-nivel" value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  >
                    <option value="A1">A1 - Iniciante / Beginner</option>
                    <option value="A2">A2 - Básico / Elementary</option>
                    <option value="B1">B1 - Intermediário / Intermediate</option>
                    <option value="B2">B2 - Intermediário Superior / Upper-Intermediate</option>
                    <option value="C1">C1 - Avançado / Advanced</option>
                    <option value="C2">C2 - Profissional / Mastery</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="curso-categoria" className="block text-sm font-semibold text-foreground mb-2">Categoria pedagógica</label>
                  <input type="text" id="curso-categoria" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} placeholder="Ex: Inglês Geral, Gramática, Conversação" className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition" />
                </div>

                <div className="md:col-span-2 rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div>
                      <label htmlFor="course-type" className="block text-sm font-semibold text-foreground mb-2">Tipo oficial do curso *</label>
                      <select
                        id="course-type"
                        value={formData.courseType}
                        onChange={(event) => {
                          const nextType = Number(event.target.value);
                          setFormData({
                            ...formData,
                            courseType: nextType,
                            syncModality: nextType === 1 ? "none" : formData.syncModality,
                          });
                        }}
                        className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                      >
                        {COURSE_TYPE_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.id}. {option.label}</option>)}
                      </select>
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">{getCourseTypeDefinition(formData.courseType).description}</p>
                    </div>

                    <div>
                      <label htmlFor="course-context" className="block text-sm font-semibold text-foreground mb-2">Contexto real (preço e regra)</label>
                      <select
                        id="course-context"
                        value={formData.contextId}
                        onChange={(event) => setFormData({ ...formData, contextId: event.target.value })}
                        className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                      >
                        <option value="">Automático pelo nome (sugestão revisável)</option>
                        {COURSE_CONTEXTS.map((context) => (
                          <option key={context.id} value={context.id}>
                            {context.label}{context.priceLabel ? ` — ${context.priceLabel}` : " — sem cobrança pelo site"}
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-base leading-6 text-muted-foreground">
                        Com contexto explícito, renomear o curso não muda preço nem regra de cobrança.
                        Contexto institucional não aceita autoinscrição.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="course-sync-modality" className="block text-sm font-semibold text-foreground mb-2">Modalidade de atendimento</label>
                      <select
                        id="course-sync-modality"
                        value={formData.syncModality}
                        onChange={(event) => setFormData({ ...formData, syncModality: event.target.value as SyncModality })}
                        disabled={formData.courseType === 1}
                        className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="none">Sem encontros síncronos</option>
                        <option value="online_individual">Encontros online individuais</option>
                        <option value="online_group">Encontros online em grupo</option>
                        <option value="presencial">Encontros presenciais</option>
                      </select>
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">{getSyncModalityLabel(formData.courseType === 1 ? "none" : formData.syncModality)}</p>
                    </div>

                    <div>
                      <label htmlFor="course-external-url" className="block text-sm font-semibold text-foreground mb-2">URL externa do curso</label>
                      <input
                        id="course-external-url"
                        type="url"
                        value={formData.externalRedirectUrl}
                        onChange={(event) => setFormData({ ...formData, externalRedirectUrl: event.target.value })}
                        placeholder="https://..."
                        className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                      />
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">Use para Hotmart ou outro ambiente externo autorizado. O link ficará visível conforme a regra da modalidade.</p>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
                  <h3 className="text-base font-black text-foreground">Finalidade e plano de curso</h3>
                  <p className="mt-1 text-base leading-6 text-muted-foreground">
                    Tradicional × Fins Específicos é o eixo pedagógico, separado do tipo de entrega.
                    Curso sem classificação continua válido; classifique um a um.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div>
                      <label htmlFor="course-purpose" className="block text-sm font-semibold text-foreground mb-2">Finalidade</label>
                      <select
                        id="course-purpose"
                        value={formData.purpose}
                        onChange={(event) => setFormData({ ...formData, purpose: event.target.value, espArea: event.target.value === "fins_especificos" ? formData.espArea : "" })}
                        className="w-full px-4 py-3 rounded-lg border border-border bg-card text-card-foreground outline-none transition focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Ainda não classificado</option>
                        {COURSE_PURPOSE_OPTIONS.map((option) => (
                          <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="course-esp-area" className="block text-sm font-semibold text-foreground mb-2">Área de fins específicos</label>
                      <select
                        id="course-esp-area"
                        value={formData.espArea}
                        disabled={formData.purpose !== "fins_especificos"}
                        onChange={(event) => setFormData({ ...formData, espArea: event.target.value })}
                        className="w-full px-4 py-3 rounded-lg border border-border bg-card text-card-foreground outline-none transition focus:ring-2 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="">Escolher área…</option>
                        {ESP_AREAS.map((area) => (
                          <option key={area.id} value={area.id}>{area.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="course-target-outcome" className="block text-sm font-semibold text-foreground mb-2">Resultado esperado</label>
                      <input
                        id="course-target-outcome"
                        type="text"
                        value={formData.targetOutcome}
                        onChange={(event) => setFormData({ ...formData, targetOutcome: event.target.value })}
                        placeholder="Texto seu, sem promessa inventada"
                        className="w-full px-4 py-3 rounded-lg border border-border outline-none transition focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div className="lg:col-span-3">
                      <label htmlFor="course-plan-summary" className="block text-sm font-semibold text-foreground mb-2">Plano de curso — resumo (resumo público na vitrine)</label>
                      <textarea id="course-plan-summary" value={formData.planSummary} onChange={(event) => setFormData({ ...formData, planSummary: event.target.value })} rows={2} className="w-full px-4 py-3 rounded-lg border border-border outline-none transition focus:ring-2 focus:ring-primary" />
                    </div>
                    <div>
                      <label htmlFor="course-plan-objectives" className="block text-sm font-semibold text-foreground mb-2">Objetivos gerais (um por linha)</label>
                      <textarea id="course-plan-objectives" value={formData.planObjectives} onChange={(event) => setFormData({ ...formData, planObjectives: event.target.value })} rows={3} className="w-full px-4 py-3 rounded-lg border border-border outline-none transition focus:ring-2 focus:ring-primary" />
                    </div>
                    <div>
                      <label htmlFor="course-plan-methodology" className="block text-sm font-semibold text-foreground mb-2">Metodologia (interno)</label>
                      <textarea id="course-plan-methodology" value={formData.planMethodology} onChange={(event) => setFormData({ ...formData, planMethodology: event.target.value })} rows={3} className="w-full px-4 py-3 rounded-lg border border-border outline-none transition focus:ring-2 focus:ring-primary" />
                    </div>
                    <div>
                      <label htmlFor="course-plan-assessment" className="block text-sm font-semibold text-foreground mb-2">Avaliação (interno)</label>
                      <textarea id="course-plan-assessment" value={formData.planAssessment} onChange={(event) => setFormData({ ...formData, planAssessment: event.target.value })} rows={3} className="w-full px-4 py-3 rounded-lg border border-border outline-none transition focus:ring-2 focus:ring-primary" />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="curso-modulos" className="block text-sm font-semibold text-foreground mb-2">Quantidade Inicial de Módulos</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    id="curso-modulos" value={formData.modules}
                    onChange={(e) => setFormData({ ...formData, modules: parseInt(e.target.value) || 4 })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Ao salvar, você será direcionado para gerenciar os módulos e aulas deste curso.</p>
                </div>

                <div>
                  <label htmlFor="curso-professor" className="block text-sm font-semibold text-foreground mb-2">Professor Responsável</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3.5 text-muted-foreground" size={18} />
                    <input
                      type="text"
                      id="curso-professor" value={formData.instructor}
                      onChange={(e) => setFormData({ ...formData, instructor: e.target.value })}
                      placeholder="Ex: Anderson Palafoz"
                      className="w-full pl-10 pr-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="curso-acesso" className="block text-sm font-semibold text-foreground mb-2">Modelo de Acesso / Precificação</label>
                  <select
                    id="curso-acesso" value={formData.isFree ? "free" : "paid"}
                    onChange={(e) => setFormData({ ...formData, isFree: e.target.value === "free", price: e.target.value === "free" ? 0 : formData.price })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground font-medium text-foreground"
                  >
                    <option value="free">Gratuito (Acesso Livre para Alunos)</option>
                    <option value="paid">Pago (Requer Assinatura / Pagamento Stripe)</option>
                  </select>
                </div>

                {!formData.isFree && (
                  <div>
                    <label htmlFor="curso-preco" className="block text-sm font-semibold text-foreground mb-2">Preço do Curso (R$)</label>
                    <input
                      type="number"
                      min={1}
                      step={0.01}
                      id="curso-preco" value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                      placeholder="Ex: 149.90"
                      className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="curso-status" className="block text-sm font-semibold text-foreground mb-2">Publicação</label>
                  <select id="curso-status" value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as "draft" | "published" | "archived" })} className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none bg-card text-card-foreground font-medium">
                    <option value="draft">Rascunho — fora da vitrine, sem venda/matrícula</option>
                    <option value="published">Publicado — aparece na vitrine</option>
                    <option value="archived">Arquivado — fora de circulação</option>
                  </select>
                </div>
                {!formData.isFree && (<>
                  <div><label htmlFor="curso-preco-fundadora" className="block text-sm font-semibold text-foreground mb-2">Preço fundadora (R$, opcional)</label><input type="number" min={0} step={0.01} id="curso-preco-fundadora" value={formData.founderPrice} onChange={(e) => setFormData({ ...formData, founderPrice: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none" /></div>
                  <div><label htmlFor="curso-periodo" className="block text-sm font-semibold text-foreground mb-2">Período do preço</label><select id="curso-periodo" value={formData.billingPeriod} onChange={(e) => setFormData({ ...formData, billingPeriod: e.target.value })} className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none bg-card text-card-foreground font-medium"><option value="">Não definido</option><option value="month">Por aluno/mês</option><option value="one_time">Pagamento único</option></select></div>
                  <div><label htmlFor="curso-min-alunos" className="block text-sm font-semibold text-foreground mb-2">Mínimo de alunos</label><input type="number" min={0} id="curso-min-alunos" value={formData.minStudents} onChange={(e) => setFormData({ ...formData, minStudents: parseInt(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none" /></div>
                  <div><label htmlFor="curso-max-alunos" className="block text-sm font-semibold text-foreground mb-2">Máximo de alunos</label><input type="number" min={0} id="curso-max-alunos" value={formData.maxStudents} onChange={(e) => setFormData({ ...formData, maxStudents: parseInt(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary outline-none" /></div>
                </>)}
                <div>
                  <label htmlFor="curso-video" className="block text-sm font-semibold text-foreground mb-2">URL do Vídeo / Áudio Introdutório</label>
                  <input
                    type="text"
                    id="curso-video" value={formData.videoUrl}
                    onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                    placeholder="YouTube URL ou link de áudio"
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="curso-capa-url" className="block text-sm font-semibold text-foreground mb-2">Imagem de Capa (URL ou Upload)</label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="url"
                      id="curso-capa-url" value={formData.imageUrl}
                      onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                      placeholder="https://... ou cole o link da imagem"
                      className="min-w-0 flex-1 rounded-lg border border-border px-4 py-3 text-sm outline-none transition focus:border-transparent focus:ring-2 focus:ring-primary"
                    />
                    <label htmlFor="course-cover-upload" className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-primary/5 px-4 py-3 text-xs font-bold text-primary transition hover:bg-primary/10 whitespace-nowrap ${uploadingCover ? "pointer-events-none opacity-60" : ""}`}>
                      {uploadingCover ? "Enviando..." : "Enviar imagem"}
                    </label>
                    <input id="course-cover-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleCoverUpload} className="sr-only" disabled={uploadingCover} />
                    {formData.imageUrl && <button type="button" onClick={() => setCoverRemovalPending(true)} className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg bg-muted px-4 py-3 text-xs font-bold text-foreground transition hover:bg-muted">Remover capa</button>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Cole um link direto ou envie JPG, PNG, WebP ou GIF. A imagem enviada fica armazenada de forma persistente.</p>
                </div>
                </div>
              </details>

              {/* Calendário e Frequência */}
              <details open className="group rounded-lg border border-border/70 bg-background/45">
                <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 py-3 text-sm font-black text-foreground marker:hidden">02. Calendário e frequência <span className="ml-1 text-xs font-normal text-muted-foreground">Dias, horários e regras</span></summary>
                <div className="grid grid-cols-1 gap-6 border-t border-border/70 p-4 pt-5 sm:p-5 md:grid-cols-3">
                <div>
                  <label htmlFor="curso-dias" className="block text-sm font-semibold text-foreground mb-2">Dias de Aula</label>
                  <input
                    type="text"
                    id="curso-dias" value={formData.classDays}
                    onChange={(e) => setFormData({ ...formData, classDays: e.target.value })}
                    placeholder="Ex: Segundas e Quartas"
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="curso-horario" className="block text-sm font-semibold text-foreground mb-2">Horário</label>
                  <input
                    type="text"
                    id="curso-horario" value={formData.classTime}
                    onChange={(e) => setFormData({ ...formData, classTime: e.target.value })}
                    placeholder="Ex: 19:00 - 20:30"
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="curso-carga" className="block text-sm font-semibold text-foreground mb-2">Carga Horária (Horas)</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    id="curso-carga" value={formData.workloadHours}
                    onChange={(e) => setFormData({ ...formData, workloadHours: parseInt(e.target.value) || 40 })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="curso-inicio" className="block text-sm font-semibold text-foreground mb-2">Data de Início</label>
                  <input
                    type="date"
                    id="curso-inicio" value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="curso-termino" className="block text-sm font-semibold text-foreground mb-2">Data de Término</label>
                  <input
                    type="date"
                    id="curso-termino" value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="curso-faltas" className="block text-sm font-semibold text-foreground mb-2">Percentual Máximo de Faltas (%)</label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    id="curso-faltas" value={formData.maxAbsencePercent}
                    onChange={(e) => setFormData({ ...formData, maxAbsencePercent: parseInt(e.target.value) || 25 })}
                    className="w-full px-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition bg-card text-card-foreground"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Acima deste percentual, o aluno reprova por frequência.</p>
                </div>
                <ExcusedPolicySelect value={formData.excusedAttendancePolicy} onChange={(value) => { if (value !== "inherit") setFormData({ ...formData, excusedAttendancePolicy: value }); }} label="Falta justificada neste curso" />
                <div className="md:col-span-2 rounded-lg border border-primary/25 bg-primary/5 p-4 dark:border-brand-900/50 dark:bg-brand-950/20">
                  <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" checked={formData.hasUnits} onChange={(e) => setFormData({ ...formData, hasUnits: e.target.checked, gradingScope: e.target.checked ? formData.gradingScope : "course" })} /> Dividir este curso em unidades</label>
                  {formData.hasUnits && <div className="mt-3 grid gap-3 sm:grid-cols-3"><label className="text-xs font-bold">Quantidade de unidades<input type="number" min={1} max={100} value={formData.unitCount} onChange={(e) => setFormData({ ...formData, unitCount: Math.max(1, Number(e.target.value) || 1) })} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card p-2" /></label><label className="text-xs font-bold">Critério<select value={formData.gradingScope} onChange={(e) => setFormData({ ...formData, gradingScope: e.target.value as "course" | "unit" })} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card p-2"><option value="course">Média do curso todo</option><option value="unit">Média de cada unidade</option></select></label><label className="text-xs font-bold">Média mínima<select value={formData.passingAverage} onChange={(e) => setFormData({ ...formData, passingAverage: Number(e.target.value) })} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card p-2"><option value={5}>5,0</option><option value={6}>6,0</option><option value={7}>7,0</option></select></label><label className="text-xs font-bold sm:col-span-3">Médias por unidade (opcional)<input type="text" placeholder='Ex.: {"1":5,"2":6,"3":7}' value={formData.unitPassingAverages || ""} onChange={(e) => setFormData({ ...formData, unitPassingAverages: e.target.value || null })} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card p-2" /></label></div>}
                  <p className="mt-2 text-xs text-muted-foreground">A regra define o critério acadêmico do curso e não altera notas já lançadas.</p>
                </div>
                </div>
              </details>

              <details open className="group rounded-lg border border-border/70 bg-background/45">
                <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 py-3 text-sm font-black text-foreground marker:hidden">03. Conteúdo, mídia e publicação <span className="ml-1 text-xs font-normal text-muted-foreground">Links, descrição e capa</span></summary>
                <div className="space-y-6 border-t border-border/70 p-4 sm:p-5">
              <div>
                <label htmlFor="course-google-drive-links" className="block text-sm font-semibold text-foreground mb-2">Materiais complementares do Google Drive</label>
                <textarea
                  id="course-google-drive-links"
                  rows={4}
                  value={formData.googleDriveLinks}
                  onChange={(e) => setFormData({ ...formData, googleDriveLinks: e.target.value })}
                  placeholder="https://drive.google.com/file/d/.../view\nhttps://docs.google.com/document/d/.../edit"
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  aria-describedby="course-google-drive-links-help"
                />
                <p id="course-google-drive-links-help" className="mt-1 text-xs text-muted-foreground">Insira um link HTTPS por linha. Apenas endereços do Google Drive ou Google Docs serão exibidos aos alunos.</p>
              </div>

              <div>
                <label htmlFor="curso-descricao" className="block text-sm font-semibold text-foreground mb-2">Descrição Detalhada e Ementa</label>
                <div className="relative">
                  <FileText className="absolute left-3 top-3.5 text-muted-foreground" size={18} />
                  <textarea
                    rows={4}
                    id="curso-descricao" value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Descreva os objetivos pedagógicos, gramática abordada, vocabulário e metodologia (ex: modelo ESA)."
                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition"
                  />
                </div>
                </div>
                </div>
              </details>

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-6 py-3 rounded-lg border border-border text-foreground font-semibold hover:bg-muted/60 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-lg bg-primary hover:bg-[#8F0E15] text-white font-bold transition flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {saving && <Loader2 className="animate-spin" size={18} />}
                  {editingId ? "Salvar Alterações" : "Criar Curso & Ir para Módulos →"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Listagem de Cursos */}
        <div className="bg-card text-card-foreground rounded-lg border border-border shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-border space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground">{activeTab === "courses" ? "Cursos Disponíveis" : "Lixeira de Cursos"}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{activeTab === "courses" ? "Consulte, filtre e acesse a estrutura pedagógica de cada curso." : "Cursos arquivados que podem ser restaurados ou excluídos permanentemente."}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-lg bg-muted p-1 border border-border">
                  <button
                    aria-pressed={activeTab === "courses"} onClick={() => setActiveTab("courses")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${activeTab === "courses" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    Ativos ({courses.length})
                  </button>
                  <button
                    aria-pressed={activeTab === "trash"} onClick={() => { setActiveTab("trash"); fetchTrash(); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${activeTab === "trash" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    Lixeira ({loadingTrash || trashError ? "—" : trashCourses.length})
                  </button>
                </div>
                {activeTab === "courses" && (
                  <span className="rounded-lg bg-muted px-3 py-1 text-xs font-bold text-muted-foreground" aria-live="polite">{filteredCourses.length} de {courses.length} curso(s)</span>
                )}
              </div>
            </div>
            <div className="md:hidden">
              <details className="rounded-lg border border-border bg-muted/30 p-3">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-foreground">Filtros avançados <span className="rounded-lg bg-card px-2 py-1 text-[10px] font-bold text-muted-foreground">{[levelFilter !== "all", typeFilter !== "all", modalityFilter !== "all"].filter(Boolean).length} ativo(s)</span></summary>
                <div className="mt-3 grid gap-2">
                  <label className="relative block"><span className="sr-only">Buscar cursos</span><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} aria-hidden="true" /><input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Buscar por título, categoria ou professor" className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20" /></label>
                  <label><span className="sr-only">Filtrar por nível</span><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todos os níveis</option><option value="A1">Básico · A1</option><option value="A2">Básico · A2</option><option value="B1">Intermediário · B1</option><option value="B2">Intermediário · B2</option><option value="C1">Avançado · C1</option><option value="C2">Avançado · C2</option></select></label>
                  <label><span className="sr-only">Filtrar por tipo de curso</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todos os tipos</option>{COURSE_TYPE_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.id}. {opt.label}</option>)}</select></label>
                  <label><span className="sr-only">Filtrar por modalidade</span><select value={modalityFilter} onChange={(event) => setModalityFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todas as modalidades</option><option value="none">Sem encontros síncronos</option><option value="online_individual">Online individual</option><option value="online_group">Online em grupo</option><option value="presencial">Presencial</option></select></label>
                  <label><span className="sr-only">Filtrar por finalidade</span><select value={purposeFilter} onChange={(event) => setPurposeFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todas as finalidades</option><option value="tradicional">Inglês Tradicional</option><option value="fins_especificos">Fins Específicos</option><option value="nao_classificado">Não classificado</option></select></label>
                </div>
              </details>
            </div>
            <div className="hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_repeat(4,minmax(150px,180px))]">
              <label className="relative block"><span className="sr-only">Buscar cursos</span><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} aria-hidden="true" /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Buscar por título, categoria ou professor" className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20" /></label>
              <label><span className="sr-only">Filtrar por nível</span><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todos os níveis</option><option value="A1">Básico · A1</option><option value="A2">Básico · A2</option><option value="B1">Intermediário · B1</option><option value="B2">Intermediário · B2</option><option value="C1">Avançado · C1</option><option value="C2">Avançado · C2</option></select></label>
              <label><span className="sr-only">Filtrar por tipo de curso</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todos os tipos</option>{COURSE_TYPE_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.id}. {opt.label}</option>)}</select></label>
              <label><span className="sr-only">Filtrar por modalidade</span><select value={modalityFilter} onChange={(event) => setModalityFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todas as modalidades</option><option value="none">Sem encontros síncronos</option><option value="online_individual">Online individual</option><option value="online_group">Online em grupo</option><option value="presencial">Presencial</option></select></label>
                  <label><span className="sr-only">Filtrar por finalidade</span><select value={purposeFilter} onChange={(event) => setPurposeFilter(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"><option value="all">Todas as finalidades</option><option value="tradicional">Inglês Tradicional</option><option value="fins_especificos">Fins Específicos</option><option value="nao_classificado">Não classificado</option></select></label>
            </div>
            {(searchTerm || levelFilter !== "all" || typeFilter !== "all" || modalityFilter !== "all" || purposeFilter !== "all") && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted-foreground font-medium">Exibindo resultados filtrados na listagem administrativa.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setLevelFilter("all");
                    setTypeFilter("all");
                    setModalityFilter("all");
                    setPurposeFilter("all");
                  }}
                  className="inline-flex min-h-11 items-center text-xs font-bold text-primary hover:underline"
                >
                  Limpar filtros
                </button>
              </div>
            )}
          </div>

          {activeTab === "courses" ? (
            loading ? (
              <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-primary" size={32} />
                <p className="text-muted-foreground font-medium">Carregando cursos...</p>
              </div>
            ) : error ? (
              <div className="p-12 text-center text-primary font-medium" role="alert"><p>{error}</p><button type="button" onClick={() => void fetchCourses()} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-4 py-2 font-bold text-primary hover:bg-primary/5">Tentar novamente</button></div>
            ) : filteredCourses.length === 0 ? (
              <div className="empty-state p-12 space-y-3">
                <BookOpen size={48} className="mx-auto text-muted-foreground/60" />
                <p className="text-muted-foreground font-medium">{courses.length === 0 ? "Nenhum curso cadastrado ainda." : "Nenhum curso corresponde aos filtros atuais."}</p>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {filteredCourses.map((course) => (
                  <div key={course.id} className="p-6 hover:bg-muted/60 transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-lg text-xs font-bold uppercase bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300">
                          {course.level === "A1" ? "Básico 1 (A1)" : course.level === "A2" ? "Básico 2 (A2)" : course.level === "B1" ? "Intermediário 1 (B1)" : course.level === "B2" ? "Intermediário 2 (B2)" : course.level === "C1" ? "Avançado 1 (C1)" : course.level === "C2" ? "Avançado 2 (C2)" : `Nível ${course.level}`}
                        </span>
                        <span className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-black ${course.status === "published" ? "border-success-600/40 text-success-700" : course.status === "archived" ? "border-border text-muted-foreground" : "border-warn-600/40 text-warn-700"}`}>{course.status === "published" ? "Publicado" : course.status === "archived" ? "Arquivado" : "Rascunho — fora da vitrine"}</span>
                        <span className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-black ${getCourseTypeDefinition(course.courseType).className}`}>
                          {getCourseTypeDefinition(course.courseType).tag}
                        </span>
                        <span className="inline-flex items-center rounded-lg border border-border px-3 py-1 text-xs font-black text-foreground">
                          {course.purpose === "tradicional"
                            ? "Inglês Tradicional"
                            : course.purpose === "fins_especificos"
                              ? `Fins Específicos${getEspAreaLabel(course.espArea) ? ` · ${getEspAreaLabel(course.espArea)}` : ""}`
                              : "Finalidade não classificada"}
                        </span>
                        <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                          <Layers size={14} /> {course.modules} Módulos
                        </span>
                        {course.instructor && (
                          <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                            <User size={14} /> {course.instructor}
                          </span>
                        )}
                      </div>
                      <h3 className="break-words text-lg font-bold text-foreground">{course.title}</h3>
                      <p className="line-clamp-2 break-words text-sm text-muted-foreground">{course.description || "Sem descrição informada."}</p>
                      <p className="text-xs font-semibold text-muted-foreground">{getSyncModalityLabel(course.syncModality)}{course.externalRedirectUrl ? " • Ambiente externo vinculado" : ""}</p>
                      {Number(course.price ?? 0) > 0 && <p className="text-sm font-bold text-foreground">R$ {Number(course.price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}{course.billingPeriod === "month" ? "/aluno/mês" : ""}{course.founderPrice ? ` · fundadora R$ ${Number(course.founderPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""}{course.minStudents && course.maxStudents ? ` · turma ${course.minStudents}–${course.maxStudents}` : ""}</p>}
                      <div className="flex flex-wrap items-center gap-2 pt-1" aria-label={`Ofertas do curso ${course.title}`}>
                        <span className="inline-flex items-center rounded-lg border border-brand-100 bg-brand-50 px-2.5 py-1 text-[11px] font-black text-brand-700 dark:border-stone-800/50 dark:bg-stone-900/30 dark:text-brand-100">
                          {offersLoading ? "Ofertas…" : `${offersByCourse[course.id]?.filter((offer) => !offer.deletedAt).length || 0} oferta(s) ativa(s)`}
                        </span>
                        {!offersLoading && (offersByCourse[course.id]?.filter((offer) => offer.status === "published" && !offer.deletedAt).length || 0) > 0 && <span className="text-[11px] font-bold text-success-600">Catálogo publicado</span>}
                        {!offersLoading && (offersByCourse[course.id]?.filter((offer) => offer.status === "draft" && !offer.deletedAt).length || 0) > 0 && <span className="text-[11px] font-bold text-warn-600">Rascunho operacional</span>}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <Link href={`/admin/cursos/${course.id}/modulos`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary/5 px-4 py-2 text-xs font-bold text-primary transition hover:bg-primary/10 dark:bg-primary/15 dark:text-brand-300">
                        <Layers size={14} aria-hidden="true" /> Gerenciar Módulos
                      </Link>
                      <Link href={`/professor/cursos/${course.id}/trilha`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary/5 px-4 py-2 text-xs font-bold text-primary transition hover:bg-primary/10 dark:bg-primary/15 dark:text-brand-300">
                        <BookOpen size={14} aria-hidden="true" /> Trilha aula a aula
                      </Link>
                      <button
                        onClick={() => handleEdit(course)}
                        className="px-4 py-2 rounded-lg bg-muted hover:bg-muted text-foreground font-semibold text-xs transition flex items-center gap-1.5"
                      >
                        <Edit2 size={14} /> Editar
                      </button>
                      <button
                        onClick={() => { setDeleteImpact(null); setCourseToDelete(course); }}
                        className="px-4 py-2 rounded-lg bg-primary/5 hover:bg-primary/10 text-primary dark:bg-primary/15 dark:text-brand-300 font-semibold text-xs transition flex items-center gap-1.5"
                      >
                        <Trash2 size={14} /> Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            loadingTrash ? (
              <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-primary" size={32} />
                <p className="text-muted-foreground font-medium">Carregando lixeira...</p>
              </div>
            ) : trashError ? (
              <div role="alert" className="p-12 text-center text-primary font-medium">
                <p>Não foi possível carregar a lixeira: {trashError} Isso não quer dizer que ela esteja vazia.</p>
                <button type="button" onClick={() => void fetchTrash()} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] px-5 py-2 font-bold text-white">Tentar novamente</button>
              </div>
            ) : trashCourses.length === 0 ? (
              <div className="empty-state p-12 space-y-3">
                <BookOpen size={48} className="mx-auto text-muted-foreground/60" />
                <p className="text-muted-foreground font-medium">A lixeira de cursos está vazia.</p>
              </div>
            ) : (
              <div>
                <div className="p-4 bg-muted/60 border-b border-border flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3 flex-wrap w-full md:w-auto pb-2 md:pb-0 border-b md:border-b-0 border-border">
                    <label htmlFor="trash-category-filter" className="text-xs font-bold text-muted-foreground">Filtrar Categoria:</label>
                    <select
                      id="trash-category-filter"
                      value={trashCategoryFilter}
                      onChange={(e) => setTrashCategoryFilter(e.target.value)}
                      className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-xs font-bold text-foreground focus:ring-primary"
                    >
                      <option value="all">Todas as Categorias</option>
                      <option value="Gramática">Gramática & Sintaxe</option>
                      <option value="Letramento">Linguística Aplicada</option>
                      <option value="Leitura">Leitura Acadêmica</option>
                      <option value="Geral">Geral</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os cursos da lixeira"
                      checked={trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).length > 0 && trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).every((c) => selectedTrashIds.includes(c.id))}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedTrashIds(Array.from(new Set([...selectedTrashIds, ...trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).map((c) => c.id)])));
                        else setSelectedTrashIds(selectedTrashIds.filter((id) => !trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).some((c) => c.id === id)));
                      }}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).every((c) => selectedTrashIds.includes(c.id))) setSelectedTrashIds(selectedTrashIds.filter((id) => !trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).some((c) => c.id === id)));
                        else setSelectedTrashIds(Array.from(new Set([...selectedTrashIds, ...trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).map((c) => c.id)])));
                      }}
                      className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-bold text-foreground hover:bg-muted transition"
                    >
                      {trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).length > 0 && trashCourses.filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter).every((c) => selectedTrashIds.includes(c.id)) ? "Desmarcar visíveis" : "Selecionar visíveis"}
                    </button>
                    <span className="px-3 py-1 rounded-lg bg-primary/10 dark:bg-brand-950/60 text-primary dark:text-brand-300 text-xs font-black">
                      {selectedTrashIds.length} item(ns) selecionado(s)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      disabled={selectedTrashIds.length === 0 || batchLoading}
                      onClick={() => setPendingBatchAction("restore")}
                      className="px-3.5 py-2 rounded-lg bg-success-600 hover:bg-success-700 text-white font-bold text-xs transition disabled:opacity-50 shadow-sm"
                    >
                      Restaurar Selecionados
                    </button>
                    <button
                      disabled={selectedTrashIds.length === 0 || batchLoading}
                      onClick={() => setPendingBatchAction("permanent_delete")}
                      className="btn-destructive min-h-11 px-4 py-2.5 text-base font-bold disabled:opacity-50"
                    >
                      Excluir Selecionados (Definitivo)
                    </button>
                    <button
                      disabled={trashCourses.length === 0 || batchLoading}
                      onClick={() => setShowEmptyTrashModal(true)}
                      className="btn-destructive min-h-11 px-4 py-2.5 text-base font-bold disabled:opacity-50"
                    >
                      <Trash2 size={14} /> Esvaziar Lixeira
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-border/70">
                  {trashCourses
                    .filter((c) => trashCategoryFilter === "all" || c.category === trashCategoryFilter)
                    .map((course) => {
                    const isSelected = selectedTrashIds.includes(course.id);
                    return (
                      <div key={course.id} className={`p-6 transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${isSelected ? "bg-primary/5 dark:bg-brand-950/20" : "hover:bg-muted/40"}`}>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            aria-label={`Selecionar curso ${course.title}`}
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedTrashIds([...selectedTrashIds, course.id]);
                              else setSelectedTrashIds(selectedTrashIds.filter((id) => id !== course.id));
                            }}
                            className="mt-1 rounded border-border text-primary focus:ring-primary"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-3">
                              <span className="px-3 py-1 rounded-lg text-xs font-bold uppercase bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300">
                                Excluído Lógico
                              </span>
                              <span className="text-xs text-muted-foreground font-semibold">
                                {course.level === "A1" ? "Básico 1 (A1)" : course.level === "A2" ? "Básico 2 (A2)" : course.level === "B1" ? "Intermediário 1 (B1)" : course.level === "B2" ? "Intermediário 2 (B2)" : course.level === "C1" ? "Avançado 1 (C1)" : course.level === "C2" ? "Avançado 2 (C2)" : `Nível ${course.level}`}
                              </span>
                            </div>
                            <h3 className="break-words text-lg font-bold text-foreground">{course.title}</h3>
                            <p className="line-clamp-2 break-words text-sm text-muted-foreground">{course.description || "Sem descrição informada."}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pl-7 md:pl-0">
                          <button
                            onClick={() => handleRestore(course.id)}
                            className="px-4 py-2 rounded-lg bg-success-50 hover:bg-success-100 text-success-700 dark:bg-success-950/40 dark:text-success-300 font-bold text-xs transition flex items-center gap-1.5"
                          >
                            Restaurar
                          </button>
                          <button
                            onClick={() => setTrashCourseToPermanentDelete(course)}
                            className="btn-destructive min-h-11 px-4 py-2.5 text-base font-bold"
                          >
                            Excluir Permanentemente
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      </div>
      {coverRemovalPending && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCoverRemovalPending(false); }}>
          <div ref={coverModalRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="remove-cover-title" className="modal-panel w-full max-w-md rounded-lg bg-card text-card-foreground p-6 shadow-lg outline-none">
            <h2 id="remove-cover-title" className="text-xl font-black text-foreground">Remover imagem de capa?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">A capa será retirada deste formulário. Para persistir a remoção, confirme salvando o curso.</p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={() => setCoverRemovalPending(false)} className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted/60">Cancelar</button><button type="button" onClick={confirmCoverRemoval} className="btn-destructive min-h-11 px-4 py-2.5 text-base font-bold">Remover imagem</button></div>
          </div>
        </div>
      )}

      {courseToDelete && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingCourse) setCourseToDelete(null); }}>
          <div ref={deleteCourseModalRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="delete-course-title" className="modal-panel w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg outline-none animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-primary">
              <div className="p-3 rounded-lg bg-primary/5 dark:bg-primary/15">
                <Trash2 size={24} />
              </div>
              <div>
                <h2 id="delete-course-title" className="text-lg font-bold text-foreground">Mover curso para a lixeira?</h2>
                <p className="text-base text-muted-foreground">Dá para restaurar na aba Lixeira. A exclusão definitiva é outra ação, lá dentro.</p>
              </div>
            </div>
            <p className="text-base text-muted-foreground leading-relaxed">
              O curso <strong className="text-foreground">{courseToDelete.title}</strong> sai do catálogo e <strong className="text-foreground">quem está matriculado perde o acesso</strong> enquanto ele estiver na lixeira. Módulos, aulas e registros ficam guardados e voltam se você restaurar.
            </p>
            {deleteImpact && (
              <div role="alert" className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-base leading-relaxed text-foreground">
                <p className="font-black">Este curso tem aluno vinculado:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {deleteImpact.activeEnrollments > 0 && <li>{deleteImpact.activeEnrollments} matrícula(s) ativa(s)</li>}
                  {deleteImpact.completedEnrollments > 0 && <li>{deleteImpact.completedEnrollments} matrícula(s) concluída(s)</li>}
                  {deleteImpact.fulfilledPurchases > 0 && <li>{deleteImpact.fulfilledPurchases} compra(s) paga(s) no Stripe</li>}
                  {deleteImpact.manualGrants > 0 && <li>{deleteImpact.manualGrants} cortesia(s) liberada(s)</li>}
                  {deleteImpact.certificates > 0 && <li>{deleteImpact.certificates} certificado(s) emitido(s)</li>}
                </ul>
                <p className="mt-2">Mover para a lixeira não apaga compra nem certificado, mas corta o acesso na hora. A exclusão definitiva fica bloqueada enquanto esses vínculos existirem.</p>
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={deletingCourse}
                onClick={() => { setCourseToDelete(null); setDeleteImpact(null); }}
                className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted/60 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingCourse}
                onClick={() => void confirmDeleteCourse(Boolean(deleteImpact))}
                className="btn-destructive min-h-11 px-5 py-2.5 text-base font-bold disabled:opacity-50"
              >
                {deletingCourse && <Loader2 className="animate-spin" size={14} />}
                {deletingCourse ? "Movendo..." : deleteImpact ? "Mover mesmo assim" : "Mover para a lixeira"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação para Esvaziar Lixeira */}
      {showEmptyTrashModal && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !batchLoading) setShowEmptyTrashModal(false); }}>
          <div ref={emptyTrashModalRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="empty-trash-title" className="modal-panel w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-6 font-sans text-card-foreground shadow-lg outline-none animate-in fade-in zoom-in-95 duration-150 sm:p-8">
            <div className="flex items-start gap-4 text-primary border-b border-border pb-4">
              <div className="p-3.5 rounded-lg bg-primary/10 dark:bg-brand-950/60 text-primary">
                <Trash2 size={28} />
              </div>
              <div className="space-y-1">
                <h2 id="empty-trash-title" className="text-xl font-black text-foreground">Esvaziar Toda a Lixeira?</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Atenção: Esta ação excluirá permanentemente <strong>{trashCourses.length} curso(s)</strong> atualmente na lixeira. Esta operação não pode ser desfeita.
                </p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={batchLoading}
                onClick={() => setShowEmptyTrashModal(false)}
                className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted/60 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={batchLoading}
                onClick={handleEmptyTrash}
                className="btn-destructive min-h-11 px-5 py-2.5 text-base font-bold disabled:opacity-50"
              >
                {batchLoading && <Loader2 className="animate-spin" size={14} />}
                {batchLoading ? "Esvaziando..." : "Sim, Esvaziar Tudo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação Detalhada para Exclusão Permanente na Lixeira */}
      {trashCourseToPermanentDelete && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingCourse) setTrashCourseToPermanentDelete(null); }}>
          <div ref={trashDeleteModalRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="trash-permanent-delete-title" className="modal-panel w-full max-w-lg space-y-6 rounded-lg border border-border bg-card p-6 font-sans text-card-foreground shadow-lg outline-none animate-in fade-in zoom-in-95 duration-150 sm:p-8">
            <div className="flex items-start gap-4 text-primary border-b border-border pb-4">
              <div className="p-3.5 rounded-lg bg-primary/10 dark:bg-brand-950/60 text-primary">
                <Trash2 size={28} />
              </div>
              <div className="space-y-1">
                <h2 id="trash-permanent-delete-title" className="text-xl font-black text-foreground">Exclusão Definitiva da Lixeira</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Atenção: Esta operação apagará permanentemente o curso e todos os dados vinculados do banco de dados. Os alunos perderão acesso.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border/80 bg-muted/50 p-4 space-y-3">
              <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">Detalhes do Curso Selecionado</p>
              <div className="space-y-1">
                <p className="break-words text-base font-bold text-foreground">{trashCourseToPermanentDelete.title}</p>
                <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground pt-1">
                  <span className="px-2.5 py-0.5 rounded-md bg-background border border-border font-bold">Nível {trashCourseToPermanentDelete.level}</span>
                  {trashCourseToPermanentDelete.category && <span className="px-2.5 py-0.5 rounded-md bg-background border border-border font-bold">Categoria: {trashCourseToPermanentDelete.category}</span>}
                  <span className="px-2.5 py-0.5 rounded-md bg-background border border-border font-bold">{trashCourseToPermanentDelete.modules} Módulos</span>
                  {trashCourseToPermanentDelete.instructor && <span className="px-2.5 py-0.5 rounded-md bg-background border border-border font-bold">Prof. {trashCourseToPermanentDelete.instructor}</span>}
                </div>
              </div>
              {trashCourseToPermanentDelete.description && (
                <p className="text-xs text-muted-foreground pt-1 border-t border-border/60 line-clamp-3">
                  {trashCourseToPermanentDelete.description}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={deletingCourse}
                onClick={() => setTrashCourseToPermanentDelete(null)}
                className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted/60 transition disabled:opacity-50"
              >
                Cancelar e Manter na Lixeira
              </button>
              <button
                type="button"
                disabled={deletingCourse}
                onClick={() => handlePermanentDelete(trashCourseToPermanentDelete.id)}
                className="btn-destructive min-h-11 px-5 py-2.5 text-base font-bold disabled:opacity-50"
              >
                {deletingCourse && <Loader2 className="animate-spin" size={14} />}
                {deletingCourse ? "Excluindo..." : "Sim, Excluir Definitivamente"}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={pendingBatchAction !== null} title={pendingBatchAction === "restore" ? "Restaurar cursos?" : "Excluir cursos permanentemente?"} description={pendingBatchAction ? `Tem certeza que deseja ${pendingBatchAction === "restore" ? "restaurar" : "excluir permanentemente"} ${selectedTrashIds.length} curso(s) selecionado(s)?${pendingBatchAction === "permanent_delete" ? " Essa ação não pode ser desfeita." : ""}` : ""} confirmLabel={pendingBatchAction === "restore" ? "Restaurar cursos" : "Excluir permanentemente"} busyLabel="Processando…" busy={batchLoading} onCancel={() => setPendingBatchAction(null)} onConfirm={() => { const action = pendingBatchAction; setPendingBatchAction(null); if (action) void handleBatchAction(action); }} />
    </div>
  );
}
