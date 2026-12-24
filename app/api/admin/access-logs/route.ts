import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, gte, ilike, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { eventLogs } from "@/drizzle/schema";
import { requireSuperAdmin } from "@/lib/admin-auth";

const EVENT_TYPES = ["login", "material_submission", "activity_complete", "course_enroll", "role_change", "legacy_fallback_read"] as const;
const MAX_LIMIT = 100;

function parseInteger(value: string | null, fallback: number) {
  const numberValue = Number(value);
  return Number.isInteger(numberValue) && numberValue >= 0 ? numberValue : fallback;
}

// Datas do filtro são dias em America/Bahia (UTC-3, sem horário de verão):
// "de hoje" começa à meia-noite de Salvador e "até hoje" termina às 23h59
// locais — em UTC puro os eventos da noite sumiam da auditoria (F5).
function parseDate(value: string | null, endOfDay = false) {
  if (!value) return null;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  const date = day
    ? new Date(`${day}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}-03:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSuperAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso restrito ao superadministrador." }, { status: 403 });
    }

    const params = request.nextUrl.searchParams;
    const limit = Math.min(Math.max(parseInteger(params.get("limit"), 25) || 25, 1), MAX_LIMIT);
    const offset = parseInteger(params.get("offset"), 0);
    const eventType = params.get("eventType")?.trim() || "";
    const userSearch = params.get("userSearch")?.trim().slice(0, 120) || "";
    const from = parseDate(params.get("from"));
    const to = parseDate(params.get("to"), true);

    if (eventType && !EVENT_TYPES.includes(eventType as (typeof EVENT_TYPES)[number])) {
      return NextResponse.json({ error: "Tipo de evento inválido." }, { status: 400 });
    }
    if (params.get("from") && !from) return NextResponse.json({ error: "Data inicial inválida." }, { status: 400 });
    if (params.get("to") && !to) return NextResponse.json({ error: "Data final inválida." }, { status: 400 });

    const filters = [
      ...(eventType ? [eq(eventLogs.eventType, eventType as (typeof EVENT_TYPES)[number])] : []),
      ...(userSearch ? [ilike(eventLogs.userEmail, `%${userSearch}%`)] : []),
      ...(from ? [gte(eventLogs.createdAt, from)] : []),
      ...(to ? [lte(eventLogs.createdAt, to)] : []),
    ];
    const where = filters.length ? and(...filters) : undefined;
    // limit+1: "Próxima" só quando há próximo registro de fato; total
    // para o painel mostrar quantas páginas existem (F12).
    const [rows, totalRows] = await Promise.all([
      db.query.eventLogs.findMany({
        where,
        orderBy: [desc(eventLogs.createdAt)],
        limit: limit + 1,
        offset,
      }),
      db.select({ value: count() }).from(eventLogs).where(where),
    ]);
    const events = rows.slice(0, limit);
    const total = totalRows[0]?.value ?? events.length;

    return NextResponse.json({ events, pagination: { limit, offset, total, hasMore: rows.length > limit }, eventTypes: EVENT_TYPES, filters: { eventType, userSearch, from: params.get("from") || "", to: params.get("to") || "" } });
  } catch (error) {
    console.error("Error loading access audit logs:", error);
    return NextResponse.json({ error: "Não foi possível carregar a auditoria de acessos." }, { status: 500 });
  }
}
