"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ExternalClassCreateForm } from "./external-class-create-form";

type ClassRecord = Record<string, unknown> & { id: number };
export function ExternalClassEditPage() {
  const params = useParams<{ id: string }>(); const [item, setItem] = useState<ClassRecord | null>(null); const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => { fetch("/api/professor/external-classes", { cache: "no-store" }).then(async (response) => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a turma."); const found = (payload.classes || []).find((entry: ClassRecord) => entry.id === Number(params.id)); if (!found) throw new Error("Turma não encontrada."); setItem(found); }).catch((cause) => setError(cause instanceof Error ? cause.message : "Não foi possível carregar a turma.")); }, [params.id, reloadKey]);
  if (error) return (<div role="alert" className="space-y-3"><p className="break-words rounded-2xl border border-primary/25 bg-primary/5 p-4 font-semibold text-primary dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-300">{error}</p><button type="button" onClick={() => { setError(""); setReloadKey((k) => k + 1); }} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-base font-bold hover:bg-muted">Tentar novamente</button></div>);
  if (!item) return <div role="status" aria-busy="true" className="rounded-2xl border border-border bg-white p-8 text-base text-muted-foreground shadow-sm dark:border-border dark:bg-card dark:text-muted-foreground">Carregando dados da turma...</div>;
  const initialValues = Object.fromEntries(Object.entries(item).filter(([key]) => ["institution", "className", "courseName", "academicTerm", "description", "classDays", "classTime", "workloadHours", "startDate", "endDate", "passingAverage", "maxAbsencePercent", "excusedAttendancePolicy", "durationType", "durationValue", "durationUnit", "hasUnits", "unitCount", "modality", "level", "meetingLink", "classroomLocation", "instructorName", "monitors"].includes(key)).map(([key, value]) => [key, value == null ? "" : key.endsWith("Date") ? String(value).slice(0, 10) : String(value)]));
  return <ExternalClassCreateForm classId={item.id} initialValues={initialValues} />;
}
