export interface TaskSubtask { id: string; title: string; completed: boolean }
export interface TaskAttachment { id: string; name: string; url: string }
export interface TaskMetadata {
  tag?: string;
  status?: "pending" | "completed";
  subtasks?: TaskSubtask[];
  attachments?: TaskAttachment[];
  order?: number;
  /** Destinatários individuais; vazio/ausente = turma/curso todo. */
  assignedStudentIds?: number[];
}

const MAX_ITEMS = 100;

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, max);
  return text || null;
}

export function safeTaskAttachmentUrl(value: unknown): string | null {
  const raw = cleanText(value, 2048);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function sanitizeTaskSubtasks(value: unknown): TaskSubtask[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const result: TaskSubtask[] = [];
  for (const item of value.slice(0, MAX_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const title = cleanText(record.title, 300);
    if (!title) continue;
    let id = cleanText(record.id, 100) || `subtask-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    result.push({ id, title, completed: record.completed === true });
  }
  return result;
}

export function sanitizeTaskAttachments(value: unknown): TaskAttachment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const result: TaskAttachment[] = [];
  for (const item of value.slice(0, MAX_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name = cleanText(record.name, 200);
    const url = safeTaskAttachmentUrl(record.url);
    if (!name || !url) continue;
    let id = cleanText(record.id, 100) || `attachment-${result.length + 1}`;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    result.push({ id, name, url });
  }
  return result;
}

export function sanitizeAssignedStudentIds(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = [...new Set(value.filter((id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0))].slice(0, MAX_ITEMS);
  return ids.length ? ids : undefined;
}

/** Tarefa individual só é visível para o aluno destinatário. */
export function activityVisibleToStudent(metadata: unknown, userId: number): boolean {
  const assigned = sanitizeAssignedStudentIds(
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>).assignedStudentIds
      : undefined,
  );
  return !assigned || assigned.includes(userId);
}

export function sanitizeTaskMetadata(value: unknown): TaskMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  const tag = cleanText(record.tag, 80);
  const order = typeof record.order === "number" && Number.isFinite(record.order)
    ? Math.max(0, Math.trunc(record.order))
    : undefined;
  return {
    ...(tag ? { tag } : {}),
    ...(record.status === "pending" || record.status === "completed" ? { status: record.status } : {}),
    ...(Array.isArray(record.subtasks) ? { subtasks: sanitizeTaskSubtasks(record.subtasks) } : {}),
    ...(Array.isArray(record.attachments) ? { attachments: sanitizeTaskAttachments(record.attachments) } : {}),
    ...(order !== undefined ? { order } : {}),
    ...(sanitizeAssignedStudentIds(record.assignedStudentIds)
      ? { assignedStudentIds: sanitizeAssignedStudentIds(record.assignedStudentIds) }
      : {}),
  };
}
