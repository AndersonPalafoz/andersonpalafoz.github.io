// @ts-nocheck
"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import Papa from "papaparse";
import Link from "next/link";
import { AcademicReportFilter, REPORT_MIN_GRADE, REPORT_MIN_ATTENDANCE, academicReportFilterLabel, filterAcademicReportRows, getMaxAbsenceFromMinimumAttendance, getMinimumAttendanceFromMaxAbsence, hasFailedByGrade, hasFailedByAttendance, summarizeAcademicReportRows } from "@/lib/external-academic-report";
import { ArrowLeft, BookOpen, Building2, Plus, Trash2, Users, Loader2, AlertCircle, Search, Edit3, X, FileSpreadsheet, BarChart3, CheckCircle2, Award, FileText, Calendar, CalendarDays, Mail, MoreVertical, Clock3, ClipboardCheck, AlertTriangle, Sparkles, RefreshCw, Timer } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { calculateSimalComposite } from "@/lib/simal-grading";
import { calculateCourseGrade, normalizeGradeInput, parseGradeNumber } from "@/lib/course-grading";
import { canAccessAdminPortal } from "@/lib/role-capabilities";
import { useRolePreview } from "@/components/role-preview";
import { ExternalClassesPageHeader, ExternalClassesSectionNav } from "@/components/external-classes-section-nav";
import { ExternalClassesManager } from "@/components/external-classes-manager";

interface ExternalStudentItem {
  id: number;
  courseOfferStudentId?: number | null;
  name: string;
  email: string | null;
  studentIdNumber: string | null;
  cpf: string | null;
  category: string | null;
  university: string | null;
  component: string | null;
  status: string;
  notes: string | null;
  manualAverage: string | null;
  manualAverageReason: string | null;
  manualAverageUpdatedAt?: string | null;
  lastSignedIn?: string | null;
}

interface ExternalClassAttendanceItem {
  id: number;
  date: string;
  attendanceData: string;
  createdAt: string;
}

interface ExternalClassGradeItem {
  id: number;
  studentId: number;
  offerId?: number | null;
  courseOfferStudentId?: number | null;
  assessmentTitle: string;
  assessmentType?: string | null;
  assessmentVersion?: string | null;
  assessmentComponent?: string | null;
  score: string;
  maxScore: string;
  rubricScores?: string | null;
  assessmentDate?: string | null;
  unitNumber?: number | null;
  feedback: string | null;
  createdAt: string;
}

interface ExternalClassMaterialItem {
  id: number;
  title: string;
  fileUrl: string;
  description: string | null;
  createdAt: string;
}

interface ExternalClassStats {
  total: number;
  active: number;
  completed: number;
}

interface AssignedTeacher {
  externalClassId: number;
  teacherId: number;
  teacherName: string | null;
  teacherEmail: string | null;
}

interface TeacherOption {
  id: number;
  name: string | null;
  email: string | null;
}

interface ExternalClassItem {
  id: number;
  institution: string;
  className: string;
  courseName: string;
  academicTerm: string;
  description: string | null;
  durationType?: "calendar_period" | "annual" | "semester" | "workload" | "custom" | null;
  durationValue?: number | null;
  durationUnit?: string | null;
  maxAbsencePercent?: number | null;
  hasUnits?: boolean | null;
  unitCount?: number | null;
  gradingScope?: string | null;
  passingAverage?: string | number | null;
  unitPassingAverages?: string | null;
  gradeStatus?: string | null;
  gradesClosedAt?: string | null;
  instructorName: string | null;
  monitors: string | null;
  students: ExternalStudentItem[];
  attendance?: ExternalClassAttendanceItem[];
  grades?: ExternalClassGradeItem[];
  materials?: ExternalClassMaterialItem[];
  stats?: ExternalClassStats;
  assignedTeachers?: AssignedTeacher[];
  offerId?: number | null;
}

type ClassFormField = "institution" | "className" | "courseName" | "academicTerm" | "description";
type ClassFormErrors = Partial<Record<ClassFormField, string>>;

type ImportedAttendanceRecord = { date: string; status: "present" | "absent" | "late" | "excused" };

const EXTERNAL_STUDENT_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
const EXTERNAL_STUDENT_IMPORT_MAX_DATA_ROWS = 1_000;
const EXTERNAL_STUDENT_IMPORT_MAX_COLUMNS = 160;
const EXTERNAL_STUDENT_IMPORT_ACCEPT = ".csv,.tsv,.xlsx";
type ExternalStudentImportFormat = "csv" | "tsv" | "xlsx";

const assertExternalStudentImportFile = (file: Pick<File, "name" | "size">): ExternalStudentImportFormat => {
  const extension = file.name.trim().toLowerCase().split(".").pop();
  if (extension !== "csv" && extension !== "tsv" && extension !== "xlsx") {
    throw new Error("Use um arquivo CSV, TSV ou XLSX. O formato XLS antigo não é aceito por segurança.");
  }
  if (file.size <= 0) throw new Error("O arquivo selecionado está vazio.");
  if (file.size > EXTERNAL_STUDENT_IMPORT_MAX_BYTES) {
    throw new Error("A planilha excede o limite de 5 MB para importação segura.");
  }
  return extension;
};

const getImportCellValue = (value: unknown): unknown => {
  if (value instanceof Date || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value && typeof value === "object") {
    const richValue = value as { text?: unknown; result?: unknown; richText?: Array<{ text?: unknown }> };
    if (typeof richValue.text === "string") return richValue.text;
    if (typeof richValue.result === "string" || typeof richValue.result === "number" || richValue.result instanceof Date) return richValue.result;
    if (Array.isArray(richValue.richText)) return richValue.richText.map((part) => part.text || "").join("");
  }
  return "";
};

const assertImportedMatrixLimits = (matrix: unknown[][]) => {
  if (matrix.length < 2) throw new Error("O arquivo precisa de um cabeçalho e ao menos uma linha de dados.");
  if (matrix.length - 1 > EXTERNAL_STUDENT_IMPORT_MAX_DATA_ROWS) {
    throw new Error("A planilha excede o limite de 1.000 alunos por importação.");
  }
  if (matrix.some((row) => row.length > EXTERNAL_STUDENT_IMPORT_MAX_COLUMNS)) {
    throw new Error("A planilha excede o limite de 160 colunas por importação.");
  }
};

const readExternalStudentImportMatrix = async (file: File): Promise<unknown[][]> => {
  const format = assertExternalStudentImportFile(file);
  if (format === "xlsx") {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true, WTF: false });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) throw new Error("A planilha não contém uma aba para importação.");
    const worksheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: "", raw: true })
      .map((row) => row.map(getImportCellValue));
    assertImportedMatrixLimits(matrix);
    return matrix;
  }

  const matrix = await new Promise<unknown[][]>((resolve, reject) => {
    Papa.parse<string[]>(file, {
      delimiter: format === "tsv" ? "\t" : "",
      skipEmptyLines: "greedy",
      worker: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          reject(new Error("Não foi possível ler o arquivo CSV/TSV. Verifique a formatação e tente novamente."));
          return;
        }
        resolve(results.data.map((row) => row.map(getImportCellValue)));
      },
      error: () => reject(new Error("Não foi possível ler o arquivo CSV/TSV.")),
    });
  });
  assertImportedMatrixLimits(matrix);
  return matrix;
};

const normalizeImportedHeader = (value: unknown) => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[_.\/-]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const cleanImportedValue = (value: unknown) => String(value ?? "").trim().replace(/^['\"]|['\"]$/g, "").trim();

const toIsoAttendanceDate = (value: unknown, academicTerm: string) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const raw = cleanImportedValue(value);
  const match = raw.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?$/);
  if (!match) return null;
  const yearFromTerm = academicTerm.match(/(19|20)\d{2}/)?.[0];
  const year = match[3] ? (match[3].length === 2 ? `20${match[3]}` : match[3]) : yearFromTerm;
  if (!year) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

const normalizeImportedAttendance = (value: unknown): ImportedAttendanceRecord["status"] | null => {
  const normalized = normalizeImportedHeader(value);
  if (["p", "presente", "present", "presenca", "1", "sim", "ok"].includes(normalized)) return "present";
  if (["f", "falta", "faltou", "absent", "ausente", "a", "0", "nao"].includes(normalized)) return "absent";
  if (["atraso", "atrasado", "late"].includes(normalized)) return "late";
  if (["justificada", "justificado", "excused", "j"].includes(normalized)) return "excused";
  return null;
};

const normalizeWorkloadHours = (value: unknown) => {
  const numeric = Number(cleanImportedValue(value).replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const formatDurationLabel = (item: Pick<ExternalClassItem, "durationType" | "durationValue" | "durationUnit">) => {
  const periodLabels: Record<string, string> = { monthly: "Mensal", bimonthly: "Bimestral", quarterly: "Trimestral", semester: "Semestral", annual: "Anual" };
  if (item.durationType === "calendar_period") return item.durationValue && item.durationValue > 1 ? `${item.durationValue} × ${periodLabels[item.durationUnit || "semester"] || item.durationUnit}` : periodLabels[item.durationUnit || "semester"] || "Período de calendário";
  if (item.durationType === "annual") return "Anual";
  if (item.durationType === "workload") return item.durationValue ? `${item.durationValue} ${item.durationUnit || "horas"}` : "Por carga horária";
  if (item.durationType === "custom") return item.durationValue ? `${item.durationValue} ${item.durationUnit || "unidade(s)"}` : "Outro formato";
  return item.durationValue && item.durationValue > 1 ? `${item.durationValue} semestres` : "Semestral";
};

const SIMAL_ASSESSMENTS = [
  { value: "simal-units-1-2-4", label: "SIMAL — Units 1, 2 & 4", type: "written", version: "A", maxScore: "8.0" },
  { value: "simal-units-1-2-4-b", label: "SIMAL — Units 1, 2 & 4 (Versão B)", type: "written", version: "B", maxScore: "8.0" },
  { value: "simal-speaking", label: "SIMAL — Speaking (prova oral)", type: "oral", version: "A/B", maxScore: "1.5" },
  { value: "simal-presentation", label: "SIMAL — Presentation", type: "presentation", version: "A/B", maxScore: "2.0" },
] as const;

const SIMAL_COMPONENTS = [
  { value: "grammar", label: "Grammar", maxScore: "2.0" },
  { value: "reading", label: "Reading", maxScore: "2.0" },
  { value: "writing", label: "Writing", maxScore: "1.5" },
  { value: "listening", label: "Listening", maxScore: "1.0" },
  { value: "speaking", label: "Speaking — nota final", maxScore: "1.5" },
  { value: "presentation", label: "Presentation", maxScore: "2.0" },
  { value: "total", label: "Nota total da prova escrita", maxScore: "8.0" },
] as const;

export default function TurmasExternasPage() {
  const { data: session } = useSession();
  const { previewRole } = useRolePreview();
  const actualCanManage = canAccessAdminPortal({ email: session?.user?.email, role: session?.user?.role }) || session?.user?.role === "professor";
  // A prévia de professor é deliberadamente somente leitura; a API continua protegendo as mutações reais.
  const canManage = !previewRole || previewRole === "admin" ? actualCanManage : false;
  const [classes, setClasses] = useState<ExternalClassItem[]>([]);
  const [availableTeachers, setAvailableTeachers] = useState<TeacherOption[]>([]);
  const [assignmentDrafts, setAssignmentDrafts] = useState<Record<number, number[]>>({});
  const [savingAssignmentId, setSavingAssignmentId] = useState<number | null>(null);
  const [assignmentFeedback, setAssignmentFeedback] = useState<Record<number, { type: "info" | "success" | "error"; message: string }>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ status?: number; title: string; message: string; action?: string } | null>(null);
  const [operationFeedback, setOperationFeedback] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [isClassFormOpen, setIsClassFormOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<null | { title: string; description: string; confirmLabel: string; run: () => void }>(null);

  const describeApiError = (status: number, fallback: string) => {
    if (status === 401) return { title: "Sessão necessária", message: "Sua sessão não está ativa. Entre novamente para acessar as turmas externas.", action: "Fazer login" };
    if (status === 403) return { title: "Acesso não autorizado", message: "Sua conta não possui permissão para gerenciar esta área. Use uma conta de professor ou administrador aprovada." };
    if (status === 404) return { title: "Recurso não encontrado", message: "A turma ou o registro solicitado não existe mais. Atualize a página para sincronizar os dados." };
    if (status >= 500) return { title: "Falha temporária no servidor", message: "O servidor não conseguiu concluir a consulta. Tente novamente em alguns instantes; nenhum dado foi inventado ou alterado." };
    return { title: "Não foi possível concluir", message: fallback };
  };

  const notifySuccess = (message: string) => {
    setOperationFeedback({ type: "success", message });
    toast.success(message);
  };

  const notifyError = (message: string) => {
    setOperationFeedback({ type: "error", message });
    toast.error(message);
  };

  const handleSendWelcomeEmail = async (studentId: number, studentName: string) => {
    try {
      setSendingEmailId(studentId);
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sendWelcomeEmail", studentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar e-mail de boas-vindas.");
      notifySuccess(`E-mail de boas-vindas enviado para ${studentName}!`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao enviar e-mail.");
    } finally {
      setSendingEmailId(null);
    }
  };
  const [classPendingDeletion, setClassPendingDeletion] = useState<ExternalClassItem | null>(null);
  const [deletingClassId, setDeletingClassId] = useState<number | null>(null);

  // Search and filters
  const [searchTerm, setSearchTerm] = useState("");
  const quickSearchInputRef = useRef<HTMLInputElement>(null);
  const [selectedInstitutionFilter, setSelectedInstitutionFilter] = useState("all");
  const [studentStatusFilter, setStudentStatusFilter] = useState("all");
  const [studentAttendanceFilter, setStudentAttendanceFilter] = useState("all");
  const [reportFilter, setReportFilter] = useState<AcademicReportFilter>("all");
  const [selectedYearFilter, setSelectedYearFilter] = useState("all");
  const [selectedSemesterFilter, setSelectedSemesterFilter] = useState("all");
  const [selectedModalityFilter, setSelectedModalityFilter] = useState("all");
  const [selectedLevelFilter, setSelectedLevelFilter] = useState("all");
  const [classSortOrder, setClassSortOrder] = useState("name_asc");

  const focusQuickSearch = () => {
    document.getElementById("external-class-quick-search")?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => quickSearchInputRef.current?.focus(), 220);
  };

  useEffect(() => {
    const handleQuickSearchShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.matches("input, textarea, select, [contenteditable='true']");
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || isTyping) return;
      event.preventDefault();
      focusQuickSearch();
    };

    window.addEventListener("keydown", handleQuickSearchShortcut);
    return () => window.removeEventListener("keydown", handleQuickSearchShortcut);
  }, []);

  // Edit class mode
  const [editingClassId, setEditingClassId] = useState<number | null>(null);

  // Edit student mode
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [activeQuickActionsId, setActiveQuickActionsId] = useState<number | null>(null);

  // Form states for creating/editing class
  const [institution, setInstitution] = useState("SIMAL");
  const [customInstitutionInput, setCustomInstitutionInput] = useState("");
  const [isCustomInstitution, setIsCustomInstitution] = useState(false);
  const [className, setClassName] = useState("");
  const [courseName, setCourseName] = useState("");
  const [academicTerm, setAcademicTerm] = useState("2026.1");
  const [description, setDescription] = useState("");
  const [classDays, setClassDays] = useState("Segundas e Quartas");
  const [classTime, setClassTime] = useState("19:00 - 20:30");
  const [workloadHours, setWorkloadHours] = useState(40);
  const [durationType, setDurationType] = useState<"calendar_period" | "annual" | "semester" | "workload" | "custom">("calendar_period");
  const [durationValue, setDurationValue] = useState(1);
  const [durationUnit, setDurationUnit] = useState("monthly");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minimumAttendancePercent, setMinimumAttendancePercent] = useState(REPORT_MIN_ATTENDANCE);
  const [hasUnits, setHasUnits] = useState(false);
  const [unitCount, setUnitCount] = useState(1);
  const [gradingScope, setGradingScope] = useState<"course" | "unit">("course");
  const [passingAverage, setPassingAverage] = useState(6);
  const [unitPassingAverages, setUnitPassingAverages] = useState<Record<number, number>>({});
  const [modality, setModality] = useState("Remota");
  const [meetingLink, setMeetingLink] = useState("");
  const [classroomLocation, setClassroomLocation] = useState("");
  const [level, setLevel] = useState("Básico (A1-A2)");
  const [isDaysModalOpen, setIsDaysModalOpen] = useState(false);
  const [tempSelectedDays, setTempSelectedDays] = useState<string[]>(["Segunda", "Quarta"]);
  const [touchedClassFields, setTouchedClassFields] = useState<Partial<Record<ClassFormField, boolean>>>({});

  const finalInstitutionValue = isCustomInstitution ? customInstitutionInput.trim() : institution.trim();

  useEffect(() => {
    if (editingClassId) return;

    const timeoutId = window.setTimeout(() => {
      const normalizedInstitution = finalInstitutionValue.toLowerCase();
      if (["simal", "megaworks"].includes(normalizedInstitution)) {
        setDurationType("annual");
        setDurationValue(1);
        setDurationUnit("year");
      } else if (["isf", "profici"].includes(normalizedInstitution)) {
        setDurationType("workload");
        setDurationValue(workloadHours || 1);
        setDurationUnit("hours");
  } else {
  setDurationType("calendar_period");
  setDurationValue(1);
  setDurationUnit("monthly");
  }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [finalInstitutionValue, editingClassId, workloadHours]);

  const validateClassForm = (): ClassFormErrors => {
    const errors: ClassFormErrors = {};
    if (!finalInstitutionValue) errors.institution = "Informe a instituição ou o programa da turma.";
    if (className.trim().length < 3) errors.className = "Informe o nome da turma com pelo menos 3 caracteres.";
    if (courseName.trim().length < 3) errors.courseName = "Informe a disciplina ou curso com pelo menos 3 caracteres.";
    if (!/^(19|20)\d{2}[./-][12]$/.test(academicTerm.trim())) errors.academicTerm = "Use o formato ano.semestre, por exemplo: 2026.1 ou 2026.2.";
    if (description.trim().length > 1000) errors.description = "A descrição deve ter no máximo 1.000 caracteres.";
    return errors;
  };

  const classFormErrors = useMemo(() => validateClassForm(), [finalInstitutionValue, className, courseName, academicTerm, description]);
  const classFormIsValid = Object.keys(classFormErrors).length === 0;

  const classFieldClassName = (field: ClassFormField) => {
    const hasError = Boolean(touchedClassFields[field] && classFormErrors[field]);
    const isValid = Boolean(touchedClassFields[field] && !classFormErrors[field]);
    return `w-full rounded-xl border bg-muted/60 dark:bg-muted p-3 text-xs font-semibold text-foreground dark:text-foreground focus:outline-none focus:ring-2 focus:ring-primary ${hasError ? "border-brand-500 focus:ring-brand-500" : isValid ? "border-success-500 focus:ring-success-500" : "border-border dark:border-border"}`;
  };

  const renderClassFieldMessage = (field: ClassFormField) => {
    if (!touchedClassFields[field]) return null;
    if (classFormErrors[field]) {
      return <p id={`class-${field}-error`} className="mt-1 text-[11px] font-semibold text-primary dark:text-brand-400" role="alert">{classFormErrors[field]}</p>;
    }
    return <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-success-600 dark:text-success-400"><CheckCircle2 size={12} aria-hidden="true" /> Campo válido</p>;
  };

  const markClassFieldTouched = (field: ClassFormField) => {
    setTouchedClassFields((current) => ({ ...current, [field]: true }));
  };

  const resetClassValidation = () => setTouchedClassFields({});

  // Form states for adding/editing student
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentIdNumber, setStudentIdNumber] = useState("");
  const [studentCpf, setStudentCpf] = useState("");
  const [studentCategory, setStudentCategory] = useState("");
  const [studentUniversity, setStudentUniversity] = useState("");
  const [studentComponent, setStudentComponent] = useState("");
  const [studentStatus, setStudentStatus] = useState("active");
  const [studentNotes, setStudentNotes] = useState("");
  const [provisioningAccess, setProvisioningAccess] = useState<number | null>(null);

  // Tab view per class: 'students' | 'attendance' | 'grades' | 'materials'
  const [activeTabByClass, setActiveTabByClass] = useState<Record<number, string>>({});

  const getAcademicContextPayload = (classId: number) => {
    const offerId = classes.find((item) => item.id === classId)?.offerId;
    return { classId, ...(offerId ? { offerId } : {}) };
  };

  const setClassWorkspaceTab = (classId: number, tab: string) => {
    setActiveTabByClass((current) => ({ ...current, [classId]: tab }));
    const selectedClass = classes.find((item) => item.id === classId);
    const url = new URL(window.location.href);
    url.searchParams.set("classId", String(classId));
    if (selectedClass?.offerId) url.searchParams.set("offerId", String(selectedClass.offerId));
    else url.searchParams.delete("offerId");
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
  };

  // Chamada state
  const [attendanceDate, setAttendanceDate] = useState<Record<number, string>>({});
  const [attendanceStatuses, setAttendanceStatuses] = useState<Record<number, Record<number, string>>>({});

  // Grades state
  const [gradeAssessmentTitle, setGradeAssessmentTitle] = useState<Record<number, string>>({});
  const [gradeStudentId, setGradeStudentId] = useState<Record<number, number>>({});
  const [gradeScore, setGradeScore] = useState<Record<number, string>>({});
  const [gradeFeedback, setGradeFeedback] = useState<Record<number, string>>({});
  const [gradeAssessmentPreset, setGradeAssessmentPreset] = useState<Record<number, string>>({});
  const [gradeAssessmentComponent, setGradeAssessmentComponent] = useState<Record<number, string>>({});
  const [gradeAssessmentDate, setGradeAssessmentDate] = useState<Record<number, string>>({});
  const [gradeRubricScores, setGradeRubricScores] = useState<Record<number, { content: string; language: string; comprehensibility: string }>>({});
  const [editingGradeId, setEditingGradeId] = useState<number | null>(null);
  const [editingGradeClassId, setEditingGradeClassId] = useState<number | null>(null);
  const [manualAverageDraft, setManualAverageDraft] = useState<Record<string, string>>({});
  const [manualAverageReasonDraft, setManualAverageReasonDraft] = useState<Record<string, string>>({});
  const [savingManualAverageKey, setSavingManualAverageKey] = useState<string | null>(null);
  const [simalBatchPreset, setSimalBatchPreset] = useState<Record<number, string>>({});
  const [simalBatchComponent, setSimalBatchComponent] = useState<Record<number, string>>({});
  const [simalBatchScores, setSimalBatchScores] = useState<Record<number, Record<number, string>>>({});
  const [simalBatchDate, setSimalBatchDate] = useState<Record<number, string>>({});

  // Materials state
  const [materialTitle, setMaterialTitle] = useState<Record<number, string>>({});
  const [materialFileUrl, setMaterialFileUrl] = useState<Record<number, string>>({});
  const [materialDescription, setMaterialDescription] = useState<Record<number, string>>({});

  const loadClasses = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetch("/api/professor/external-classes", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const description = describeApiError(res.status, data.error || "Erro ao carregar turmas externas.");
        setLoadError({ status: res.status, ...description });
        throw new Error(description.message);
      }
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setAvailableTeachers(Array.isArray(data.availableTeachers) ? data.availableTeachers : []);
      setLastUpdatedAt(new Date());
      setOperationFeedback(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro inesperado ao carregar turmas externas.";
      setLoadError((current) => current ?? { title: "Não foi possível carregar as turmas", message });
      notifyError(message);
    } finally {
      setLoading(false);
    }
  };

  const [activeTab, setActiveTab] = useState<"classes" | "trash">("classes");
  const [trashClasses, setTrashClasses] = useState<ExternalClassItem[]>([]);
  const [loadingTrash, setLoadingTrash] = useState(false);

  const assignmentIdsForClass = (cls: ExternalClassItem) => assignmentDrafts[cls.id] ?? (cls.assignedTeachers ?? []).map((assignment) => assignment.teacherId);

  const toggleTeacherAssignment = (classId: number, teacherId: number, checked: boolean, fallback: number[]) => {
    setAssignmentDrafts((current) => {
      const selected = current[classId] ?? fallback;
      const next = checked ? Array.from(new Set([...selected, teacherId])) : selected.filter((id) => id !== teacherId);
      return { ...current, [classId]: next };
    });
    setAssignmentFeedback((current) => ({ ...current, [classId]: { type: "info", message: "Alterações pendentes. Salve para atualizar o acesso dos professores." } }));
  };

  const saveTeacherAssignments = async (cls: ExternalClassItem) => {
    try {
      setSavingAssignmentId(cls.id);
      setAssignmentFeedback((current) => ({ ...current, [cls.id]: { type: "info", message: "Atualizando os acessos dos professores…" } }));
      const response = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setTeacherAssignments", ...getAcademicContextPayload(cls.id), teacherIds: assignmentIdsForClass(cls) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar os professores atribuídos.");
      notifySuccess(data.message || "Professores atribuídos à turma.");
      setAssignmentFeedback((current) => ({ ...current, [cls.id]: { type: "success", message: data.message || "Atribuições salvas com sucesso. Os novos acessos já estão ativos." } }));
      setAssignmentDrafts((current) => {
        const { [cls.id]: ignored, ...rest } = current;
        return rest;
      });
      await loadClasses();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível atualizar os professores atribuídos.";
      notifyError(message);
      setAssignmentFeedback((current) => ({ ...current, [cls.id]: { type: "error", message } }));
    } finally {
      setSavingAssignmentId(null);
    }
  };

  const loadTrash = async () => {
    try {
      setLoadingTrash(true);
      const res = await fetch("/api/professor/external-classes?mode=trash", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setTrashClasses(Array.isArray(data.classes) ? data.classes : []);
      }
    } catch (err) {
      console.error("Erro ao carregar lixeira de turmas:", err);
    } finally {
      setLoadingTrash(false);
    }
  };

  const handleRestoreClass = async (classId: number) => {
    try {
      const res = await fetch(`/api/professor/external-classes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restoreClass", classId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao restaurar turma.");
      notifySuccess("Turma externa restaurada com sucesso!");
      void loadClasses();
      void loadTrash();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao restaurar turma.");
    }
  };

  const handlePermanentDeleteClass = async (classId: number) => {
    if (!confirm("Tem certeza que deseja excluir permanentemente esta turma e seus dados? Esta ação não pode ser desfeita.")) return;
    try {
      const res = await fetch(`/api/professor/external-classes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "permanentDeleteClass", classId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir permanentemente.");
      notifySuccess("Turma externa excluída permanentemente.");
      void loadTrash();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const classId = Number(params.get("classId"));
    const tab = params.get("tab");
    const timeoutId = window.setTimeout(() => {
      if (Number.isInteger(classId) && classId > 0 && tab) {
        setActiveTabByClass({ [classId]: tab });
      }
      void loadClasses();
      void loadTrash();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const offerId = Number(params.get("offerId"));
    const tab = params.get("tab");
    if (!Number.isInteger(offerId) || offerId <= 0 || !tab) return;
    const selectedClass = classes.find((item) => item.offerId === offerId);
    if (selectedClass) {
      const timeoutId = window.setTimeout(() => {
        setActiveTabByClass((current) => ({ ...current, [selectedClass.id]: tab }));
      }, 0);
      const url = new URL(window.location.href);
      url.searchParams.set("classId", String(selectedClass.id));
      window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
      return () => window.clearTimeout(timeoutId);
    }
  }, [classes]);

  // Visão consolidada por instituição
  const institutionSummary = useMemo(() => {
    const summary: Record<string, { classesCount: number; studentsCount: number; activeCount: number }> = {};
    for (const cls of classes) {
      if (!summary[cls.institution]) {
        summary[cls.institution] = { classesCount: 0, studentsCount: 0, activeCount: 0 };
      }
      summary[cls.institution].classesCount += 1;
      summary[cls.institution].studentsCount += cls.students.length;
      summary[cls.institution].activeCount += cls.students.filter(s => s.status === "active").length;
    }
    return summary;
  }, [classes]);

  const operationalMetrics = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let upcomingLessons = 0;
    let pendingAttendance = 0;
    let lowAttendanceStudents = 0;
    let pendingAssessments = 0;
    let potentialCertificates = 0;

    for (const cls of classes) {
      const startDateValue = (cls as any).startDate ? new Date((cls as any).startDate) : null;
      const endDateValue = (cls as any).endDate ? new Date((cls as any).endDate) : null;
      const isActive = !endDateValue || endDateValue >= today;
      if (isActive && startDateValue && startDateValue >= today) upcomingLessons += 1;
      if (isActive && (cls.attendance?.length || 0) === 0 && cls.students.length > 0) pendingAttendance += 1;

      const attendanceByStudent = new Map<number, { total: number; absent: number }>();
      for (const attendance of cls.attendance || []) {
        try {
          const values = JSON.parse(attendance.attendanceData) as Record<string, string>;
          for (const student of cls.students) {
            const current = attendanceByStudent.get(student.id) || { total: 0, absent: 0 };
            const status = values[String(student.id)];
            if (status) {
              current.total += 1;
              if (status === "absent") current.absent += 1;
            }
            attendanceByStudent.set(student.id, current);
          }
        } catch {
          // Dados legados inválidos não devem interromper o resumo operacional.
        }
      }
      for (const student of cls.students) {
        const attendance = attendanceByStudent.get(student.id);
        if (attendance && attendance.total > 0 && (attendance.absent / attendance.total) * 100 >= (cls.maxAbsencePercent ?? 25) * 0.8) lowAttendanceStudents += 1;
        const hasGrade = (cls.grades || []).some((grade) => grade.studentId === student.id);
        if (isActive && student.status === "active" && !hasGrade) pendingAssessments += 1;
        if (student.status === "active" && hasGrade && (!attendance || attendance.total === 0 || (attendance.absent / attendance.total) * 100 < (cls.maxAbsencePercent ?? 25))) potentialCertificates += 1;
      }
    }

    return { activeClasses: classes.filter((cls) => !(cls as any).endDate || new Date((cls as any).endDate) >= today).length, upcomingLessons, pendingAttendance, lowAttendanceStudents, pendingAssessments, potentialCertificates };
  }, [classes]);

  const uniqueInstitutions = useMemo(() => {
    const instSet = new Set<string>();
    classes.forEach(c => instSet.add(c.institution));
    return Array.from(instSet);
  }, [classes]);

  const uniqueYears = useMemo(() => {
    const yearSet = new Set<string>();
    classes.forEach(c => {
      const match = c.academicTerm?.match(/(?:19|20)\d{2}/);
      if (match) yearSet.add(match[0]);
    });
    return Array.from(yearSet).sort().reverse();
  }, [classes]);

  const filteredClasses = useMemo(() => {
    return classes.map((cls) => {
      // Calcular faltas por aluno com base nas chamadas registradas
      const maxAbs = cls.maxAbsencePercent ?? 25;
      const filteredStudents = cls.students.filter((s) => {
        const matchesStatus = studentStatusFilter === "all" || s.status === studentStatusFilter;
        const term = searchTerm.toLowerCase();
        const matchesTerm = !term || s.name.toLowerCase().includes(term) || (s.email && s.email.toLowerCase().includes(term)) || (s.studentIdNumber && s.studentIdNumber.toLowerCase().includes(term)) || (s.cpf && s.cpf.toLowerCase().includes(term)) || (s.category && s.category.toLowerCase().includes(term)) || (s.university && s.university.toLowerCase().includes(term)) || (s.component && s.component.toLowerCase().includes(term));
        
        // Calcular frequência e faltas reais
        let totalSessions = 0;
        let absentCount = 0;
        if (cls.attendance) {
          cls.attendance.forEach((att) => {
            try {
              const parsed = JSON.parse(att.attendanceData) as Record<string, string>;
              const status = parsed[String(s.id)];
              if (status) {
                totalSessions++;
                if (status === "absent") absentCount++;
              }
            } catch {}
          });
        }
        const absencePercent = totalSessions > 0 ? (absentCount / totalSessions) * 100 : 0;
        const isAboveLimit = totalSessions > 0 && absencePercent > maxAbs;
        const isNearLimit = totalSessions > 0 && absencePercent >= (maxAbs * 0.8) && absencePercent <= maxAbs;
        const isRegular = totalSessions === 0 || absencePercent < (maxAbs * 0.8);

        let matchesAttendanceFilter = true;
        if (studentAttendanceFilter === "above_limit") {
          matchesAttendanceFilter = isAboveLimit;
        } else if (studentAttendanceFilter === "near_limit") {
          matchesAttendanceFilter = isNearLimit;
        } else if (studentAttendanceFilter === "regular") {
          matchesAttendanceFilter = isRegular;
        }

        return matchesStatus && matchesTerm && matchesAttendanceFilter;
      });

      return {
        ...cls,
        filteredStudents,
      };
    }).filter((cls) => {
      const matchesInstitution = selectedInstitutionFilter === "all" || cls.institution.toLowerCase() === selectedInstitutionFilter.toLowerCase();
      
      const termYear = cls.academicTerm || "";
      const matchesYear = selectedYearFilter === "all" || termYear.includes(selectedYearFilter);
      const matchesSemester = selectedSemesterFilter === "all" || termYear.includes(`.${selectedSemesterFilter}`) || termYear.includes(`/${selectedSemesterFilter}`) || termYear.includes(`-${selectedSemesterFilter}`) || termYear.toLowerCase().includes(`${selectedSemesterFilter}º`);

      const classModality = (cls as any).modality || "Remota";
      const matchesModality = selectedModalityFilter === "all" || classModality.toLowerCase() === selectedModalityFilter.toLowerCase();

      const classLevel = (cls as any).level || "Básico (A1-A2)";
      const matchesLevel = selectedLevelFilter === "all" || classLevel.toLowerCase().includes(selectedLevelFilter.toLowerCase());

      const term = searchTerm.toLowerCase();
      const matchesClassSearch = !term || cls.className.toLowerCase().includes(term) || cls.courseName.toLowerCase().includes(term) || cls.institution.toLowerCase().includes(term);
      const hasMatchingStudents = cls.filteredStudents.length > 0;
      return matchesInstitution && matchesYear && matchesSemester && matchesModality && matchesLevel && (matchesClassSearch || hasMatchingStudents);
    }).sort((a, b) => {
      if (classSortOrder === "name_asc") {
        return a.className.localeCompare(b.className);
      } else if (classSortOrder === "name_desc") {
        return b.className.localeCompare(a.className);
      } else if (classSortOrder === "students_desc") {
        return (b.students?.length || 0) - (a.students?.length || 0);
      } else if (classSortOrder === "level") {
        const levelA = (a as any).level || "";
        const levelB = (b as any).level || "";
        return levelA.localeCompare(levelB);
      }
      return 0;
    });
  }, [classes, selectedInstitutionFilter, studentStatusFilter, selectedYearFilter, selectedSemesterFilter, selectedModalityFilter, selectedLevelFilter, searchTerm, classSortOrder]);

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedClassFields({ institution: true, className: true, courseName: true, academicTerm: true, description: true });
    const validationErrors = validateClassForm();
    const finalInstitution = finalInstitutionValue;
    if (Object.keys(validationErrors).length > 0) {
      notifyError("Revise os campos destacados antes de salvar a turma.");
      return;
    }
    try {
      setSubmitting(true);
      const action = editingClassId ? "updateClass" : "createClass";
      const body = editingClassId
        ? { action, classId: editingClassId, institution: finalInstitution, className, courseName, academicTerm, description, classDays, classTime, workloadHours, durationType, durationValue, durationUnit, startDate, endDate, maxAbsencePercent: getMaxAbsenceFromMinimumAttendance(minimumAttendancePercent), hasUnits, unitCount, gradingScope, passingAverage, unitPassingAverages: hasUnits && gradingScope === "unit" ? JSON.stringify(unitPassingAverages) : null, modality, meetingLink, classroomLocation, level }
        : { action, institution: finalInstitution, className, courseName, academicTerm, description, classDays, classTime, workloadHours, durationType, durationValue, durationUnit, startDate, endDate, maxAbsencePercent: getMaxAbsenceFromMinimumAttendance(minimumAttendancePercent), hasUnits, unitCount, gradingScope, passingAverage, unitPassingAverages: hasUnits && gradingScope === "unit" ? JSON.stringify(unitPassingAverages) : null, modality, meetingLink, classroomLocation, level };

      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar turma.");
      notifySuccess(editingClassId ? "Turma atualizada com sucesso!" : "Turma externa criada com sucesso!");
      resetClassForm();
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao salvar turma.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEditClass = (cls: ExternalClassItem) => {
    setIsClassFormOpen(true);
    setEditingClassId(cls.id);
    const standardList = ["IsF", "PROFICI", "SIMAL", "Megaworks", "UFBA"];
    if (standardList.includes(cls.institution)) {
      setInstitution(cls.institution);
      setIsCustomInstitution(false);
      setCustomInstitutionInput("");
    } else {
      setInstitution("Outro");
      setIsCustomInstitution(true);
      setCustomInstitutionInput(cls.institution);
    }
    setClassName(cls.className);
    setCourseName(cls.courseName);
    setAcademicTerm(cls.academicTerm);
    setDescription(cls.description || "");
    setClassDays((cls as any).classDays || "Segundas e Quartas");
    setClassTime((cls as any).classTime || "19:00 - 20:30");
    setWorkloadHours((cls as any).workloadHours || 40);
    setDurationType((cls.durationType as "calendar_period" | "annual" | "semester" | "workload" | "custom") || "calendar_period");
    setDurationValue((cls as any).durationValue || 1);
    setDurationUnit((cls as any).durationUnit || ((cls as any).durationType === "workload" ? "hours" : "semester"));
    setStartDate((cls as any).startDate ? new Date((cls as any).startDate).toISOString().split('T')[0] : "");
    setEndDate((cls as any).endDate ? new Date((cls as any).endDate).toISOString().split('T')[0] : "");
    setMinimumAttendancePercent(getMinimumAttendanceFromMaxAbsence((cls as any).maxAbsencePercent));
    setHasUnits(Boolean((cls as any).hasUnits));
    setUnitCount(Math.max(1, Number((cls as any).unitCount) || 1));
    setGradingScope((cls as any).gradingScope === "unit" ? "unit" : "course");
    setPassingAverage(parseGradeNumber((cls as any).passingAverage) ?? REPORT_MIN_GRADE);
    try { setUnitPassingAverages(JSON.parse((cls as any).unitPassingAverages || "{}")); } catch { setUnitPassingAverages({}); }
    setModality((cls as any).modality || "Remota");
    setMeetingLink((cls as any).meetingLink || "");
    setClassroomLocation((cls as any).classroomLocation || "");
    setLevel((cls as any).level || "Básico (A1-A2)");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetClassForm = () => {
    setEditingClassId(null);
    setInstitution("SIMAL");
    setCustomInstitutionInput("");
    setIsCustomInstitution(false);
    setClassName("");
    setCourseName("");
    setAcademicTerm("2026.1");
    setDescription("");
    setClassDays("Segundas e Quartas");
    setClassTime("19:00 - 20:30");
    setWorkloadHours(40);
    setDurationType("annual");
    setDurationValue(1);
    setDurationUnit("year");
    setStartDate("");
    setEndDate("");
    setMinimumAttendancePercent(REPORT_MIN_ATTENDANCE);
    setHasUnits(false);
    setUnitCount(1);
    setGradingScope("course");
    setPassingAverage(REPORT_MIN_GRADE);
    setUnitPassingAverages({});
    setModality("Remota");
    setMeetingLink("");
    setClassroomLocation("");
    setLevel("Básico (A1-A2)");
    resetClassValidation();
  };

  const handleDuplicateClass = async (classItem: ExternalClassItem) => {
    try {
      setSubmitting(true);
      const res = await fetch("/api/professor/external-classes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "duplicateClass", classId: classItem.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível duplicar a turma.");
      notifySuccess(`Turma duplicada como “${data.classItem?.className || "nova turma"}”. Revise as datas antes de usar.`);
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Não foi possível duplicar a turma.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClass = (classId: number) => {
    const selectedClass = classes.find((item) => item.id === classId);
    if (!selectedClass) {
      notifyError("Turma externa não encontrada. Atualize a página e tente novamente.");
      return;
    }
    setClassPendingDeletion(selectedClass);
  };

  const confirmDeleteClass = async () => {
    if (!classPendingDeletion) return;
    const classId = classPendingDeletion.id;
    try {
      setDeletingClassId(classId);
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteClass", classId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir turma.");
      const summary = data.deletedSummary;
      if (summary) {
        notifySuccess(`Turma '${summary.className}' excluída. Removidos: ${summary.students} aluno(s), ${summary.attendance} chamada(s), ${summary.grades} nota(s) e ${summary.materials} material(is).`);
      } else {
        notifySuccess("Turma externa excluída com sucesso.");
      }
      setClassPendingDeletion(null);
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao excluir turma.");
    } finally {
      setDeletingClassId(null);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !studentName) {
      notifyError("Selecione uma turma e informe o nome do aluno.");
      return;
    }
    try {
      setSubmitting(true);
      const action = editingStudentId ? "updateStudent" : "addStudent";
      const body = editingStudentId
        ? { action, studentId: editingStudentId, studentName, studentEmail, studentIdNumber, studentCpf, studentCategory, studentUniversity, studentComponent, studentStatus, studentNotes }
        : { action, classId: selectedClassId, studentName, studentEmail, studentIdNumber, studentCpf, studentCategory, studentUniversity, studentComponent, studentStatus, studentNotes };

      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar aluno.");
      notifySuccess(editingStudentId ? "Dados do aluno atualizados!" : "Aluno matriculado com sucesso!");
      resetStudentForm();
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao salvar aluno.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEditStudent = (student: ExternalStudentItem, classId: number) => {
    setEditingStudentId(student.id);
    setSelectedClassId(classId);
    setStudentName(student.name);
    setStudentEmail(student.email || "");
    setStudentIdNumber(student.studentIdNumber || "");
    setStudentCpf(student.cpf || "");
    setStudentCategory(student.category || "");
    setStudentUniversity(student.university || "");
    setStudentComponent(student.component || "");
    setStudentStatus(student.status);
    setStudentNotes(student.notes || "");
    window.scrollTo({ top: 400, behavior: "smooth" });
  };

  const resendExternalStudentPassword = async (classId: number, studentId: number, studentName: string) => {
    setSendingEmailId(studentId);
    try {
      const response = await fetch("/api/admin/external-students/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, studentIds: [studentId], action: "resend" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível reenviar a senha temporária.");
      toast.success(`Nova senha temporária enviada para ${studentName}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível reenviar a senha temporária.");
    } finally {
      setSendingEmailId(null);
    }
  };

  const provisionExternalAccess = async (classId: number) => {
    setProvisioningAccess(classId);
    try {
      const response = await fetch("/api/admin/external-students/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, action: "resend" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível provisionar os acessos.");
      toast.success(`${data.emailed || 0} instrução(ões) de acesso enviada(s) pelo Resend.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível provisionar os acessos.");
    } finally {
      setProvisioningAccess(null);
    }
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setSelectedClassId(null);
    setStudentName("");
    setStudentEmail("");
    setStudentIdNumber("");
    setStudentCpf("");
    setStudentCategory("");
    setStudentUniversity("");
    setStudentComponent("");
    setStudentStatus("active");
    setStudentNotes("");
  };

  const handleDeleteStudent = async (studentId: number) => {
    try {
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteStudent", studentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao remover aluno.");
      notifySuccess("Aluno removido da turma com sucesso.");
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao remover aluno.");
    }
  };

  // Handlers para Chamada, Notas e Materiais
  const selectAttendanceDate = (classId: number, date: string, attendance: ExternalClassAttendanceItem[] = []) => {
    const savedAttendance = attendance.find((item) => item.date === date);
    let savedStatuses: Record<number, string> = {};
    try {
      const parsed = savedAttendance ? JSON.parse(savedAttendance.attendanceData) as Record<string, string> : {};
      savedStatuses = Object.fromEntries(Object.entries(parsed).map(([studentId, status]) => [Number(studentId), status]));
    } catch {
      savedStatuses = {};
    }
    setAttendanceDate((current) => ({ ...current, [classId]: date }));
    setAttendanceStatuses((current) => ({ ...current, [classId]: savedStatuses }));
  };

  const handleEditAttendance = (classId: number, date: string, attendance: ExternalClassAttendanceItem[]) => {
    selectAttendanceDate(classId, date, attendance);
    setClassWorkspaceTab(classId, "attendance");
    window.setTimeout(() => document.getElementById(`attendance-editor-${classId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };

  const handleSaveAttendance = async (classId: number, students: ExternalStudentItem[]) => {
    const date = attendanceDate[classId] || new Date().toISOString().split("T")[0];
    const dataMap = attendanceStatuses[classId] || {};
    const finalMap: Record<number, string> = {};
    for (const s of students) {
      finalMap[s.id] = dataMap[s.id] || "present";
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "saveAttendance", ...getAcademicContextPayload(classId), date, attendanceData: finalMap }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar chamada.");
      notifySuccess("Chamada registrada com sucesso!");
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao salvar chamada.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveGrade = async (classId: number) => {
    const sId = gradeStudentId[classId];
    const preset = SIMAL_ASSESSMENTS.find((item) => item.value === gradeAssessmentPreset[classId]);
    const title = gradeAssessmentTitle[classId] || preset?.label || "";
    const component = gradeAssessmentComponent[classId] || (preset?.type === "oral" ? "speaking" : preset?.type === "presentation" ? "presentation" : "total");
    const componentPreset = SIMAL_COMPONENTS.find((item) => item.value === component);
    const scoreVal = gradeScore[classId];
    const rubric = gradeRubricScores[classId];
    const rubricValues = rubric ? [rubric.content, rubric.language, rubric.comprehensibility].map(parseGradeNumber) : [];
    const hasValidRubric = rubricValues.length === 3 && rubricValues.every((value): value is number => value !== null && Number.isFinite(value));
    const computedRubricScore = hasValidRubric ? rubricValues.reduce((sum, value) => sum + value, 0).toFixed(2) : "";
    const effectiveScore = preset?.type === "oral" && computedRubricScore ? computedRubricScore : scoreVal;
        const maxVal = componentPreset?.maxScore || preset?.maxScore || "10.0";
    const normalizedScore = normalizeGradeInput(effectiveScore);
    const normalizedMaxVal = normalizeGradeInput(maxVal);
    const fb = gradeFeedback[classId] || "";
    if (!sId || !title || normalizedScore === null || normalizedMaxVal === null) {
      notifyError("Selecione o aluno e informe a avaliação e a nota.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingGradeId ? "updateGrade" : "saveGrade",
          ...getAcademicContextPayload(classId),
          gradeId: editingGradeId || undefined,
          studentId: sId,
          courseOfferStudentId: classes.find((item) => item.id === classId)?.students.find((student) => student.id === sId)?.courseOfferStudentId ?? undefined,
          assessmentTitle: title,
          assessmentType: preset?.type || "custom",
          assessmentVersion: preset?.version || null,
          assessmentComponent: component,
          score: normalizedScore,
          maxScore: normalizedMaxVal,
          rubricScores: rubric ? JSON.stringify(rubric) : null,
          assessmentDate: gradeAssessmentDate[classId] || new Date().toISOString().slice(0, 10),
          feedback: fb,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar nota.");
      notifySuccess(editingGradeId ? "Avaliação atualizada com sucesso!" : "Nota lançada com sucesso!");
      setEditingGradeId(null);
      setEditingGradeClassId(null);
      setGradeAssessmentTitle(prev => ({ ...prev, [classId]: "" }));
      setGradeAssessmentPreset(prev => ({ ...prev, [classId]: "" }));
      setGradeAssessmentComponent(prev => ({ ...prev, [classId]: "" }));
      setGradeAssessmentDate(prev => ({ ...prev, [classId]: "" }));
      setGradeScore(prev => ({ ...prev, [classId]: "" }));
      setGradeFeedback(prev => ({ ...prev, [classId]: "" }));
      setGradeRubricScores(prev => ({ ...prev, [classId]: { content: "", language: "", comprehensibility: "" } }));
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao salvar nota.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSimalBatch = async (classItem: ExternalClassItem) => {
    const classId = classItem.id;
    const preset = SIMAL_ASSESSMENTS.find((item) => item.value === simalBatchPreset[classId]);
    const component = simalBatchComponent[classId] || (preset?.type === "presentation" ? "presentation" : "total");
    const componentPreset = SIMAL_COMPONENTS.find((item) => item.value === component);
    const scores = simalBatchScores[classId] || {};
    const gradesList = classItem.students.filter((student) => String(scores[student.id] || "").trim()).map((student) => ({ studentId: student.id, courseOfferStudentId: student.courseOfferStudentId ?? undefined, score: String(scores[student.id]).trim() }));
    if (!preset || gradesList.length === 0) {
      notifyError("Selecione uma avaliação SIMAL e informe ao menos uma nota.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/professor/external-classes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "saveBatchGrades", ...getAcademicContextPayload(classId), assessmentTitle: preset.label, assessmentType: preset.type, assessmentVersion: preset.version, assessmentComponent: component,                                       maxScore: componentPreset?.maxScore || preset.maxScore, assessmentDate: simalBatchDate[classId] || new Date().toISOString().slice(0, 10), unitNumber: (document.getElementById(`simal_unit_${classId}`) as HTMLSelectElement)?.value || null, gradesList }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar as notas SIMAL.");
      notifySuccess(`${data.processedCount || gradesList.length} nota(s) SIMAL registrada(s) com sucesso.`);
      setSimalBatchScores((current) => ({ ...current, [classId]: {} }));
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao salvar notas SIMAL.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditGrade = (classId: number, grade: ExternalClassGradeItem) => {
    const preset = SIMAL_ASSESSMENTS.find((item) => item.label === grade.assessmentTitle && (!grade.assessmentVersion || item.version === grade.assessmentVersion));
    let rubric: { content: string; language: string; comprehensibility: string } = { content: "", language: "", comprehensibility: "" };
    if (grade.rubricScores) {
      try {
        const parsed = JSON.parse(grade.rubricScores) as Partial<typeof rubric>;
        rubric = { content: String(parsed.content || ""), language: String(parsed.language || ""), comprehensibility: String(parsed.comprehensibility || "") };
      } catch {
        // Rubricas antigas inválidas continuam editáveis sem interromper o formulário.
      }
    }
    setEditingGradeId(grade.id);
    setEditingGradeClassId(classId);
    setGradeStudentId((current) => ({ ...current, [classId]: grade.studentId }));
    setGradeAssessmentPreset((current) => ({ ...current, [classId]: preset?.value || "" }));
    setGradeAssessmentTitle((current) => ({ ...current, [classId]: grade.assessmentTitle }));
    setGradeAssessmentComponent((current) => ({ ...current, [classId]: grade.assessmentComponent || "total" }));
    setGradeScore((current) => ({ ...current, [classId]: grade.score }));
    setGradeAssessmentDate((current) => ({ ...current, [classId]: grade.assessmentDate || new Date().toISOString().slice(0, 10) }));
    setGradeFeedback((current) => ({ ...current, [classId]: grade.feedback || "" }));
    setGradeRubricScores((current) => ({ ...current, [classId]: rubric }));
    setClassWorkspaceTab(classId, "grades");
    window.setTimeout(() => document.getElementById(`grade-editor-${classId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };

  const cancelGradeEdit = () => {
    setEditingGradeId(null);
    setEditingGradeClassId(null);
    setGradeAssessmentPreset((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setGradeAssessmentTitle((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setGradeAssessmentComponent((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setGradeScore((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setGradeFeedback((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setGradeRubricScores((current) => Object.fromEntries(Object.keys(current).map((key) => [key, { content: "", language: "", comprehensibility: "" }])));
  };

  const handleSaveManualAverage = async (classId: number, student: ExternalStudentItem, draftOverride?: string, reasonOverride?: string) => {
    const key = `${classId}:${student.id}`;
    const draft = (draftOverride ?? manualAverageDraft[key] ?? student.manualAverage ?? "").trim();
    const reason = (reasonOverride ?? manualAverageReasonDraft[key] ?? student.manualAverageReason ?? "").trim();
    if (draft) {
      const parsed = parseGradeNumber(draft);
      if (parsed === null || parsed < 0 || parsed > 10) {
        notifyError("A média manual deve estar entre 0 e 10. Use ponto ou vírgula para casas decimais.");
        return;
      }
      if (reason.length < 8) {
        notifyError("Informe uma justificativa com pelo menos 8 caracteres para o ajuste manual.");
        return;
      }
    }
    try {
      setSavingManualAverageKey(key);
      const response = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setManualAverage", ...getAcademicContextPayload(classId), studentId: student.id, manualAverage: draft || null, manualAverageReason: draft ? reason : null }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível ajustar a média.");
      notifySuccess(data.message || "Média atualizada.");
      setManualAverageDraft((current) => ({ ...current, [key]: draft }));
      setManualAverageReasonDraft((current) => ({ ...current, [key]: reason }));
      await loadClasses();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Não foi possível ajustar a média.");
    } finally {
      setSavingManualAverageKey(null);
    }
  };

  const handleSetGradeStatus = async (classId: number, status: "open" | "closed") => {
    try {
      setSubmitting(true);
      const response = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setGradeStatus", ...getAcademicContextPayload(classId), gradeStatus: status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível alterar o estado das notas.");
      notifySuccess(status === "closed" ? "Notas fechadas para esta turma." : "Lançamento de notas reaberto.");
      await loadClasses();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Não foi possível alterar o estado das notas.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGrade = async (gradeId: number) => {
    try {
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteGrade", gradeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir nota.");
      notifySuccess("Nota excluída com sucesso.");
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao excluir nota.");
    }
  };

  const handleAddMaterial = async (classId: number) => {
    const title = materialTitle[classId];
    const url = materialFileUrl[classId];
    const desc = materialDescription[classId] || "";

    if (!title || !url) {
      notifyError("Informe o título e o link/URL do material.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "addMaterial",
          ...getAcademicContextPayload(classId),
          materialTitle: title,
          fileUrl: url,
          materialDescription: desc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao adicionar material.");
      notifySuccess("Material vinculado à turma com sucesso!");
      setMaterialTitle(prev => ({ ...prev, [classId]: "" }));
      setMaterialFileUrl(prev => ({ ...prev, [classId]: "" }));
      setMaterialDescription(prev => ({ ...prev, [classId]: "" }));
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao adicionar material.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMaterial = async (materialId: number) => {
    try {
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteMaterial", materialId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir material.");
      notifySuccess("Material removido com sucesso.");
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao excluir material.");
    }
  };

  const formatReportNumber = (value: number | null) => value === null ? "—" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);

  const escapeReportHtml = (value: unknown) => String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");

  const getAcademicReportRows = (cls: ExternalClassItem) => {
    const minimumAttendance = getMinimumAttendanceFromMaxAbsence(cls.maxAbsencePercent);
    const attendanceByStudent = new Map<number, { present: number; absent: number; late: number; excused: number; total: number }>();
    for (const attendance of cls.attendance || []) {
      try {
        const attendanceData = JSON.parse(attendance.attendanceData) as Record<string, string>;
        for (const student of cls.students) {
          const status = attendanceData[String(student.id)];
          if (!status) continue;
          const current = attendanceByStudent.get(student.id) || { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
          current.total += 1;
          if (status === "present") current.present += 1;
          else if (status === "absent") current.absent += 1;
          else if (status === "late") current.late += 1;
          else current.excused += 1;
          attendanceByStudent.set(student.id, current);
        }
      } catch {
        // Registros inválidos não interrompem a exportação dos demais dados persistidos.
      }
    }

    return cls.students.map((student) => {
      const attendance = attendanceByStudent.get(student.id) || { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
      const studentGrades = (cls.grades || []).filter((grade) => grade.studentId === student.id);
      const simalGrade = calculateSimalComposite(studentGrades);
      const configuredGrade = calculateCourseGrade({ hasUnits: cls.hasUnits, unitCount: cls.unitCount, gradingScope: cls.gradingScope, passingAverage: cls.passingAverage, unitPassingAverages: cls.unitPassingAverages }, studentGrades.map((grade) => { const score = parseGradeNumber(grade.score); const max = parseGradeNumber(grade.maxScore); return { score: max !== null && max > 0 && score !== null ? (score / max) * 10 : null, unit: grade.unitNumber }; }));
      const calculatedAverage = simalGrade.isSimal ? simalGrade.finalScore : configuredGrade.average;
      const manualAverage = parseGradeNumber(student.manualAverage);
      const averageGrade = manualAverage !== null ? manualAverage : calculatedAverage;
      const countedAttendance = attendance.present + attendance.late + attendance.absent;
      const attendancePercent = countedAttendance > 0 ? ((attendance.present + attendance.late) / countedAttendance) * 100 : null;
      const minimumGrade = parseGradeNumber(cls.passingAverage) ?? REPORT_MIN_GRADE;
      const gradePassed = averageGrade === null ? null : averageGrade >= minimumGrade;
      const failedByGrade = gradePassed === false || hasFailedByGrade({ averageGrade, attendancePercent }, minimumGrade) && gradePassed !== null;
      const failedByAttendance = hasFailedByAttendance({ averageGrade, attendancePercent }, minimumAttendance);
      return {
        student,
        attendance,
        attendancePercent,
        grades: studentGrades,
        simalGrade,
        averageGrade,
        calculatedAverage,
        manualAverage,
        manualAverageReason: student.manualAverageReason,
        gradePassed,
        failedByGrade,
        failedByAttendance,
      };
    });
  };

  const academicStatusLabel = (row: Pick<ReturnType<typeof getAcademicReportRows>[number], "gradePassed" | "averageGrade" | "attendancePercent" | "failedByGrade" | "failedByAttendance">) => {
    if (row.failedByGrade && row.failedByAttendance) return "Reprovado por nota e falta";
    if (row.failedByGrade) return "Reprovado por nota";
    if (row.failedByAttendance) return "Reprovado por falta";
    if (row.gradePassed === null || row.averageGrade === null) return "Pendente: média";
    if (row.attendancePercent === null) return "Pendente: frequência";
    return "Aprovado";
  };

  const comparisonChartData = useMemo(() => classes.map((cls) => {
    const rows = getAcademicReportRows(cls);
    const gradeBuckets = [0, 0, 0, 0];
    const attendanceBuckets = [0, 0, 0];
    for (const row of rows) {
      if (row.averageGrade !== null) {
        const gradeIndex = row.averageGrade < 5 ? 0 : row.averageGrade < 6 ? 1 : row.averageGrade < 8 ? 2 : 3;
        gradeBuckets[gradeIndex] += 1;
      }
      if (row.attendancePercent !== null) {
        const attendanceIndex = row.attendancePercent < 75 ? 0 : row.attendancePercent < 90 ? 1 : 2;
        attendanceBuckets[attendanceIndex] += 1;
      }
    }
    return { id: cls.id, className: cls.className, studentCount: cls.students.length, gradeBuckets, attendanceBuckets };
  }), [classes]);

  const exportAcademicCsv = (cls: ExternalClassItem, filter: AcademicReportFilter = reportFilter) => {
    const minimumGrade = parseGradeNumber(cls.passingAverage) ?? REPORT_MIN_GRADE;
    const minimumAttendance = getMinimumAttendanceFromMaxAbsence(cls.maxAbsencePercent);
    const rows = filterAcademicReportRows(getAcademicReportRows(cls), filter, minimumGrade, minimumAttendance);
    const csvRows = [
      ["RELATÓRIO ACADÊMICO — NOTAS E PRESENÇAS"],
      ["Instituição", cls.institution],
      ["Turma", cls.className],
      ["Oferta / contexto", cls.offerId ?? "Legada"],
      ["Curso / Disciplina", cls.courseName],
      ["Período", cls.academicTerm],
      ["Nível", (cls as any).level || "Não informado"],
      ["Modalidade", (cls as any).modality || "Não informada"],
      ["Gerado em", new Date().toLocaleString("pt-BR")],
      ["Filtro aplicado", academicReportFilterLabel(filter, minimumAttendance, minimumGrade)],
      ["Frequência mínima (%)", formatReportNumber(minimumAttendance)],
      ["Alunos incluídos", rows.length],
      [],
      ["Aluno", "Matrícula acadêmica", "CPF", "E-mail", "Categoria", "Universidade", "Componente", "Status do aluno", "Situação acadêmica", "Presenças", "Faltas", "Atrasos", "Justificadas", "Total de chamadas", "Frequência (%)", "Notas", "Prova SIMAL (0–8)", "Apresentação (0–2)", "Nota SIMAL (0–10)", "Média (0–10)"],
      ...rows.map(({ student, attendance, attendancePercent, grades, simalGrade, averageGrade, gradePassed, failedByGrade, failedByAttendance }) => [
        student.name,
        student.courseOfferStudentId ?? "",
        student.cpf || "",
        student.email || "",
        student.category || "",
        student.university || "",
        student.component || "",
        student.status,
        academicStatusLabel({ attendancePercent, averageGrade, gradePassed, failedByGrade, failedByAttendance }),
        attendance.present,
        attendance.absent,
        attendance.late,
        attendance.excused,
        attendance.total,
        attendancePercent === null ? "" : formatReportNumber(attendancePercent),
        grades.map((grade) => `${grade.assessmentTitle}: ${grade.score}/${grade.maxScore}`).join("; "),
        simalGrade.isSimal ? formatReportNumber(simalGrade.proofScore) : "",
        simalGrade.isSimal ? formatReportNumber(simalGrade.presentationScore) : "",
        simalGrade.isSimal ? formatReportNumber(simalGrade.finalScore) : "",
        averageGrade === null ? "" : formatReportNumber(averageGrade),
      ]),
    ];
    const content = "\uFEFF" + csvRows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio_academico_${cls.offerId ?? `legado-${cls.id}`}_${filter}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notifySuccess(`Relatório CSV exportado com o filtro: ${academicReportFilterLabel(filter, minimumAttendance, minimumGrade)}.`);
  };

  const exportAcademicXlsx = async (cls: ExternalClassItem, filter: AcademicReportFilter = reportFilter) => {
    const XLSX = await import("xlsx");
    const minimumGrade = parseGradeNumber(cls.passingAverage) ?? REPORT_MIN_GRADE;
    const minimumAttendance = getMinimumAttendanceFromMaxAbsence(cls.maxAbsencePercent);
    const rows = filterAcademicReportRows(getAcademicReportRows(cls), filter, minimumGrade, minimumAttendance);
    const headers = ["Aluno", "Matrícula acadêmica", "CPF", "E-mail", "Categoria", "Universidade", "Componente", "Status do aluno", "Situação acadêmica", "Presenças", "Faltas", "Atrasos", "Justificadas", "Total de chamadas", "Frequência (%)", "Notas", "Prova SIMAL (0–8)", "Apresentação (0–2)", "Nota SIMAL (0–10)", "Média (0–10)"];
    const dataRows = rows.map(({ student, attendance, attendancePercent, grades, simalGrade, averageGrade, gradePassed, failedByGrade, failedByAttendance }) => [
      student.name,
      student.courseOfferStudentId ?? "",
      student.cpf || "",
      student.email || "",
      student.category || "",
      student.university || "",
      student.component || "",
      student.status,
      academicStatusLabel({ attendancePercent, averageGrade, gradePassed, failedByGrade, failedByAttendance }),
      attendance.present,
      attendance.absent,
      attendance.late,
      attendance.excused,
      attendance.total,
      attendancePercent === null ? "" : formatReportNumber(attendancePercent),
      grades.map((grade) => `${grade.assessmentTitle}: ${grade.score}/${grade.maxScore}`).join("; "),
      simalGrade.isSimal ? formatReportNumber(simalGrade.proofScore) : "",
      simalGrade.isSimal ? formatReportNumber(simalGrade.presentationScore) : "",
      simalGrade.isSimal ? formatReportNumber(simalGrade.finalScore) : "",
      averageGrade === null ? "" : formatReportNumber(averageGrade),
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["RELATÓRIO ACADÊMICO — NOTAS E PRESENÇAS"],
      ["Instituição", cls.institution, "Turma", cls.className, "Oferta / contexto", cls.offerId ?? "Legada", "Curso / Disciplina", cls.courseName],
      ["Período", cls.academicTerm, "Nível", (cls as any).level || "Não informado", "Modalidade", (cls as any).modality || "Não informada"],
      ["Gerado em", new Date().toLocaleString("pt-BR"), "Filtro aplicado", academicReportFilterLabel(filter, minimumAttendance, minimumGrade)],
      ["Frequência mínima (%)", formatReportNumber(minimumAttendance), "Média mínima", formatReportNumber(minimumGrade), "Alunos incluídos", rows.length],
      [],
      headers,
      ...dataRows,
    ]);
    worksheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];
    worksheet["!cols"] = [24, 18, 16, 30, 18, 18, 18, 16, 26, 12, 10, 10, 13, 17, 16, 42, 17, 18, 17, 14].map((wch) => ({ wch }));
    worksheet["!autofilter"] = { ref: `A7:T${7 + dataRows.length}` };
    worksheet["!freeze"] = { xSplit: 0, ySplit: 7 };
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Relatório acadêmico");
    XLSX.writeFile(workbook, `relatorio_academico_${cls.offerId ?? `legado-${cls.id}`}_${filter}.xlsx`);
    notifySuccess(`Relatório Excel exportado com o filtro: ${academicReportFilterLabel(filter, minimumAttendance, minimumGrade)}.`);
  };

  const exportAcademicPdf = (cls: ExternalClassItem, filter: AcademicReportFilter = reportFilter) => {
    const minimumGrade = parseGradeNumber(cls.passingAverage) ?? REPORT_MIN_GRADE;
    const minimumAttendance = getMinimumAttendanceFromMaxAbsence(cls.maxAbsencePercent);
    const reportRows = filterAcademicReportRows(getAcademicReportRows(cls), filter, minimumGrade, minimumAttendance);
    const reportSummary = summarizeAcademicReportRows(reportRows, minimumGrade, minimumAttendance);
    const generatedAt = new Date().toLocaleString("pt-BR");
    const rowsHtml = reportRows.map(({ student, attendance, attendancePercent, grades, simalGrade, averageGrade, gradePassed, failedByGrade, failedByAttendance }) => `
      <tr>
        <td><strong>${escapeReportHtml(student.name)}</strong><br><small>${escapeReportHtml(student.email || "E-mail não informado")}</small></td>
        <td>${escapeReportHtml(student.courseOfferStudentId ?? "Legada")}</td>
        <td>${escapeReportHtml(student.cpf || "—")}</td>
        <td>${attendance.present}</td>
        <td>${attendance.absent}</td>
        <td>${attendance.late}</td>
        <td>${attendance.excused}</td>
        <td>${attendance.total}</td>
        <td>${escapeReportHtml(formatReportNumber(attendancePercent))}</td>
        <td>${escapeReportHtml(`${grades.map((grade) => `${grade.assessmentTitle}: ${grade.score}/${grade.maxScore}`).join("; ") || "Sem notas"}`)}</td>
        <td>${escapeReportHtml(simalGrade.isSimal ? `${formatReportNumber(simalGrade.proofScore)}/8` : "—")}</td>
        <td>${escapeReportHtml(simalGrade.isSimal ? `${formatReportNumber(simalGrade.presentationScore)}/2` : "—")}</td>
        <td>${escapeReportHtml(simalGrade.isSimal ? `${formatReportNumber(simalGrade.finalScore)}/10` : "—")}</td>
        <td>${escapeReportHtml(formatReportNumber(averageGrade))}</td>
        <td class="status ${failedByGrade || failedByAttendance ? "status-failed" : averageGrade === null || attendancePercent === null ? "status-pending" : "status-approved"}">${escapeReportHtml(academicStatusLabel({ attendancePercent, averageGrade, gradePassed, failedByGrade, failedByAttendance }))}</td>
      </tr>`).join("");
    const clampPercent = (value: number) => Math.max(0, Math.min(100, value));
    const reportSummaryHtml = `<section class="summary" aria-label="Resumo de aprovação e reprovação">
      <div class="summary-title"><strong>Resumo do desempenho acadêmico</strong><span>${reportSummary.total} aluno(s) no recorte</span></div>
      <div class="chart-row"><span class="chart-label approved-label">Aprovados</span><div class="bar-track"><span class="bar-approved" style="width:${clampPercent(reportSummary.approvedPercent)}%"></span></div><strong>${reportSummary.approved} (${formatReportNumber(reportSummary.approvedPercent)}%)</strong></div>
      <div class="chart-row"><span class="chart-label failed-label">Reprovados</span><div class="bar-track"><span class="bar-failed" style="width:${clampPercent(reportSummary.failedPercent)}%"></span></div><strong>${reportSummary.failed} (${formatReportNumber(reportSummary.failedPercent)}%)</strong></div>
      <div class="chart-row"><span class="chart-label insufficient-label">Dados insuficientes</span><div class="bar-track"><span class="bar-insufficient" style="width:${clampPercent(reportSummary.insufficientDataPercent)}%"></span></div><strong>${reportSummary.insufficientData} (${formatReportNumber(reportSummary.insufficientDataPercent)}%)</strong></div>
      <div class="summary-details"><span>Nota abaixo do limite: <b>${reportSummary.failedByGrade}</b></span><span>Frequência abaixo do limite: <b>${reportSummary.failedByAttendance}</b></span></div>
    </section>`;
    const printWindow = window.open("", "_blank", "width=1200,height=800");
    if (!printWindow) {
      notifyError("Não foi possível abrir a pré-visualização. Permita pop-ups para exportar o PDF.");
      return;
    }
    printWindow.opener = null;
    printWindow.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>Relatório acad��mico — ${escapeReportHtml(cls.className)}</title><style>
      @page { size: A4 landscape; margin: 12mm; } body { font-family: Arial, sans-serif; color: #1f2937; font-size: 10px; line-height: 1.35; } header { border-bottom: 4px solid #dc2626; padding: 0 0 13px; margin-bottom: 16px; } h1 { margin: 0 0 5px; color: #b91c1c; font-size: 22px; letter-spacing: -0.02em; } h2 { margin: 0 0 7px; color: #111827; font-size: 14px; } .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0 16px; } .meta div { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px; } .meta b { display: block; color: #6b7280; font-size: 8px; text-transform: uppercase; margin-bottom: 3px; } .summary { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 12px; margin: 12px 0 16px; page-break-inside: avoid; } .summary-title { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; color: #374151; } .summary-title span { color: #6b7280; font-size: 9px; } .chart-row { display: grid; grid-template-columns: 105px 1fr 105px; align-items: center; gap: 8px; margin: 6px 0; } .chart-label { font-size: 9px; font-weight: 700; } .approved-label { color: #166534; } .failed-label { color: #991b1b; } .insufficient-label { color: #4b5563; } .bar-track { height: 10px; overflow: hidden; border-radius: 999px; background: #e5e7eb; } .bar-track span { display: block; height: 100%; min-width: 0; border-radius: 999px; } .bar-approved { background: #16a34a; } .bar-failed { background: #dc2626; } .bar-insufficient { background: #9ca3af; } .chart-row strong { text-align: right; font-size: 9px; color: #374151; } .summary-details { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 8px; padding-top: 7px; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 8px; } table { width: 100%; border-collapse: collapse; table-layout: fixed; } thead { display: table-header-group; } tr { page-break-inside: avoid; } th { background: #991b1b; color: white; text-align: left; padding: 7px 5px; font-size: 7px; letter-spacing: 0.02em; } td { border-bottom: 1px solid #e5e7eb; padding: 6px 4px; vertical-align: top; font-size: 8px; overflow-wrap: anywhere; } td.status { font-weight: 700; white-space: nowrap; } .status-approved { color: #166534; } .status-failed { color: #991b1b; } .status-pending { color: #92400e; } tr:nth-child(even) td { background: #f9fafb; } small { color: #6b7280; } footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 8px; } </style></head><body>
      <header><h1>Relatório Acadêmico</h1><h2>${escapeReportHtml(cls.courseName)} — ${escapeReportHtml(cls.className)}</h2><div>Documento gerado em ${escapeReportHtml(generatedAt)}</div></header>
      ${reportSummaryHtml}
      <div class="meta"><div><b>Instituição</b>${escapeReportHtml(cls.institution)}</div><div><b>Oferta / contexto</b>${escapeReportHtml(cls.offerId ?? `Legada — turma ${cls.id}`)}</div><div><b>Período</b>${escapeReportHtml(cls.academicTerm)}</div><div><b>Nível</b>${escapeReportHtml((cls as any).level || "Não informado")}</div><div><b>Modalidade</b>${escapeReportHtml((cls as any).modality || "Não informada")}</div><div><b>Filtro aplicado</b>${escapeReportHtml(academicReportFilterLabel(filter, minimumAttendance, minimumGrade))}</div><div><b>Frequência mínima</b>${formatReportNumber(minimumAttendance)}%</div><div><b>Alunos incluídos</b>${reportRows.length}</div></div>
      <table><thead><tr><th>Aluno / e-mail</th><th>Matrícula acadêmica</th><th>CPF</th><th>Pres.</th><th>Faltas</th><th>Atrasos</th><th>Just.</th><th>Total</th><th>Freq. %</th><th>Notas</th><th>Prova SIMAL</th><th>Apresentação</th><th>Nota SIMAL</th><th>Média final</th><th>Situação</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="15">Nenhum aluno cadastrado nesta turma.</td></tr>'}</tbody></table>
      <footer>Relatório acadêmico interno. Os dados apresentados correspondem aos registros persistidos da turma no momento da exportação. Critérios de reprovação: média inferior a ${minimumGrade.toFixed(1)} ou frequência inferior a ${minimumAttendance.toFixed(1)}% quando aplicáveis.</footer>
      </body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
    notifySuccess(`Pré-visualização PDF aberta com o filtro: ${academicReportFilterLabel(filter, minimumAttendance, minimumGrade)}.`);
  };

  const downloadStudentTemplate = async () => {
    const XLSX = await import("xlsx");
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["Nome completo", "CPF", "E-mail", "Matrícula", "Categoria", "Universidade", "Componente", "Dias", "Horário", "CH", "Professor", "Status"],
      ["Exemplo: Ana Silva", "", "ana@example.com", "", "Estudante", "UFBA", "Básico", "Quarta", "18:00 às 22:00", "16H", "", "active"],
    ]);
    worksheet["!cols"] = [24, 15, 30, 16, 20, 20, 18, 14, 20, 10, 24, 14].map((wch) => ({ wch }));
    worksheet["!autofilter"] = { ref: "A1:L2" };
    worksheet["!freeze"] = { xSplit: 0, ySplit: 1 };
    worksheet["!rows"] = [{ hpt: 24 }, { hpt: 20 }];
    XLSX.utils.book_append_sheet(workbook, worksheet, "Alunos");
    const instructions = XLSX.utils.aoa_to_sheet([
      ["MODELO DE IMPORTAÇÃO — TURMAS EXTERNAS"],
      ["Preencha a aba Alunos mantendo a primeira linha de cabeçalhos. Uma linha representa um aluno."],
      ["Campos obrigatórios", "Nome completo"],
      ["Status aceitos", "active, completed ou inactive"],
      ["Datas de chamada", "Use colunas no formato Presença DD/MM/AAAA com valores presente, ausente, atrasado ou justificado."],
      ["Observação", "As colunas adicionais podem ser mantidas; o sistema ignora campos não reconhecidos."],
    ]);
    instructions["!cols"] = [{ wch: 24 }, { wch: 100 }];
    instructions["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
    XLSX.utils.book_append_sheet(workbook, instructions, "Instruções");
    XLSX.writeFile(workbook, "modelo-importacao-alunos-turma-externa.xlsx");
    notifySuccess("Modelo de planilha baixado.");
  };

  // Importação segura de CSV/TSV/XLSX para os layouts IsF e PROFICI.
  const runCsvImport = async (classId: number, fileName: string, csvData: Array<Record<string, unknown> & { attendanceRecords: ImportedAttendanceRecord[] }>, classMetadata: Record<string, string | number>, attendanceColumnsDetected: number, skippedRows: number) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/professor/external-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "importCsvStudents", ...getAcademicContextPayload(classId), csvData, classMetadata }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao importar alunos.");
      const format = /\.xlsx$/i.test(fileName) ? "Excel" : "CSV/TSV";
      const attendanceMessage = attendanceColumnsDetected > 0 ? ` ${attendanceColumnsDetected} coluna(s) de presença identificada(s).` : "";
      const skippedMessage = skippedRows > 0 ? ` ${skippedRows} linha(s) sem nome foram ignoradas.` : "";
      notifySuccess(`${format}: ${data.importedCount} aluno(s) importado(s) e ${data.updatedCount || 0} atualizado(s).${attendanceMessage}${skippedMessage}`);
      void loadClasses();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao processar arquivo de alunos.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvImport = async (classId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setSubmitting(true);
      const matrix = await readExternalStudentImportMatrix(file);

      const rawHeaders = (matrix[0] || []).map((header) => cleanImportedValue(header));
      const headers = rawHeaders.map(normalizeImportedHeader);
      const selectedClass = classes.find((item) => item.id === classId);
      const academicTerm = selectedClass?.academicTerm || "";
      const csvData: Array<Record<string, unknown> & { attendanceRecords: ImportedAttendanceRecord[] }> = [];
      const classMetadata: Record<string, string | number> = {};
      let attendanceColumnsDetected = 0;
      let skippedRows = 0;

      const firstValue = (row: Record<string, unknown>, ...keys: string[]) => {
        for (const key of keys) {
          const value = cleanImportedValue(row[key]);
          if (value) return value;
        }
        return "";
      };

      for (let i = 1; i < matrix.length; i++) {
        const values = matrix[i] || [];
        const row: Record<string, unknown> = {};
        const attendanceRecords: ImportedAttendanceRecord[] = [];
        headers.forEach((header, index) => {
          if (!header) return;
          const value = values[index] ?? "";
          row[header] = value;
          const attendanceDate = toIsoAttendanceDate(rawHeaders[index], academicTerm);
          if (attendanceDate) {
            attendanceColumnsDetected += 1;
            const status = normalizeImportedAttendance(value);
            if (status) attendanceRecords.push({ date: attendanceDate, status });
          }
        });

        const name = firstValue(row, "nome", "nome completo", "nome do aluno", "student name");
        if (!name) {
          skippedRows += 1;
          continue;
        }

        const email = firstValue(row, "email", "e mail", "correio eletronico");
        const cpf = firstValue(row, "cpf");
        const studentIdNumber = firstValue(row, "studentidnumber", "matricula", "numero de matricula", "id");
        const category = firstValue(row, "category", "categoria");
        const university = firstValue(row, "university", "universidade", "instituicao");
        const component = firstValue(row, "component", "componente", "nivel");
        const days = firstValue(row, "dias", "turma");
        const time = firstValue(row, "horario", "hora");
        const workload = normalizeWorkloadHours(firstValue(row, "ch", "carga horaria", "carga horaria total"));
        const instructor = firstValue(row, "professor", "teacher");
        const monitors = firstValue(row, "monitores", "monitor");

        if (days && !classMetadata.classDays) classMetadata.classDays = days;
        if (time && !classMetadata.classTime) classMetadata.classTime = time;
        if (component && !classMetadata.level) classMetadata.level = component;
        if (workload && !classMetadata.workloadHours) classMetadata.workloadHours = workload;
        if (instructor && !classMetadata.instructorName) classMetadata.instructorName = instructor;
        if (monitors && !classMetadata.monitors) classMetadata.monitors = monitors;

        csvData.push({ name, email, cpf, studentIdNumber, category, university, component, attendanceRecords });
      }

      if (csvData.length === 0) {
        throw new Error("Nenhum aluno válido encontrado. A coluna Nome completo é obrigatória.");
      }

      setPendingConfirm({
        title: "Confirmar importação de alunos?",
        description: [
          `Prévia da importação: ${csvData.length} ${csvData.length === 1 ? "registro válido" : "registros válidos"}.`,
          skippedRows > 0 ? `${skippedRows} linha(s) sem nome serão ignoradas.` : "Nenhuma linha sem nome foi encontrada.",
          attendanceColumnsDetected > 0 ? `${attendanceColumnsDetected} coluna(s) de presença serão processadas.` : "Nenhuma coluna de presença foi detectada.",
          "A API verificará duplicidades e informará quantos registros foram criados ou atualizados.",
        ].join(" "),
        confirmLabel: "Importar alunos",
        run: () => void runCsvImport(classId, file.name, csvData, classMetadata, attendanceColumnsDetected, skippedRows),
      });
      return;
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Erro ao processar arquivo de alunos.");
    } finally {
      setSubmitting(false);
      e.target.value = "";
    }
  };

  return <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8"><div className="page-container space-y-6"><ExternalClassesPageHeader eyebrow="Área externa" title="Turmas externas" description="Escolha uma área para trabalhar: crie, gerencie turmas ou organize alunos." /><ExternalClassesSectionNav /><ExternalClassesManager /></div></main>;
}
