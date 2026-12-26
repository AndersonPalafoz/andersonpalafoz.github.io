"use client";

import { EXCUSED_POLICY_LABELS, type ExcusedAttendancePolicy } from "@/lib/attendance-rule";

export function ExcusedPolicySelect({
  value,
  onChange,
  className = "",
  label = "Falta justificada nesta turma/curso",
  allowInherit = false,
}: {
  value: ExcusedAttendancePolicy | "inherit";
  onChange: (value: ExcusedAttendancePolicy | "inherit") => void;
  className?: string;
  label?: string;
  allowInherit?: boolean;
}) {
  return (
    <label className={`text-base font-bold text-foreground ${className}`}>
      {label}
      <select
        name="excusedAttendancePolicy"
        value={value}
        onChange={(event) => onChange(event.target.value as ExcusedAttendancePolicy | "inherit")}
        className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base font-normal text-foreground outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
      >
        {allowInherit && <option value="inherit">Herdar do curso (padrão: conta como falta)</option>}
        <option value="absence">{EXCUSED_POLICY_LABELS.absence}</option>
        <option value="neutral">{EXCUSED_POLICY_LABELS.neutral}</option>
      </select>
      <span className="mt-1 block text-sm font-normal leading-5 text-muted-foreground">
        Vale para frequência, boletim e relatórios do aluno e do professor.
      </span>
    </label>
  );
}
