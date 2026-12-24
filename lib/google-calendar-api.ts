import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";

interface GoogleTokenPayload {
  provider?: string;
  accessToken?: string;
  accessTokenExpires?: number;
  scope?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  description?: string | null;
  location?: string | null;
  htmlLink?: string | null;
  meetingLink?: string | null;
  allDay?: boolean;
  source: "google";
}

export class GoogleCalendarError extends Error {
  code: "NOT_CONNECTED" | "INSUFFICIENT_SCOPE" | "API_ERROR";
  constructor(code: GoogleCalendarError["code"], message: string) {
    super(message);
    this.name = "GoogleCalendarError";
    this.code = code;
  }
}

export async function getGoogleCalendarAccess(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET }) as GoogleTokenPayload | null;
  if (!token || token.provider !== "google" || !token.accessToken) {
    throw new GoogleCalendarError("NOT_CONNECTED", "Nenhuma conta Google com acesso ao Calendar está conectada nesta sessão.");
  }

  // O JWT só guarda access token com este escopo (lib/auth.ts); token
  // legado sem o escopo não é aceito aqui.
  if (!(token.scope || "").split(/\s+/).includes("https://www.googleapis.com/auth/calendar.readonly")) {
    throw new GoogleCalendarError("INSUFFICIENT_SCOPE", "A sessão Google precisa ser autorizada novamente com acesso de leitura ao Calendar.");
  }

  // Sem refresh token na sessão: access token vencido (ou sem prazo
  // conhecido) exige autorizar o Calendar novamente.
  if (!token.accessTokenExpires || token.accessTokenExpires < Date.now() + 60_000) {
    throw new GoogleCalendarError("NOT_CONNECTED", "A autorização do Google Calendar expirou. Conecte a conta novamente.");
  }
  return { accessToken: token.accessToken };
}

export async function fetchGoogleCalendarEvents(accessToken: string, timeMin: Date, timeMax: Date): Promise<GoogleCalendarEvent[]> {
  const events: GoogleCalendarEvent[] = [];
  let pageToken: string | undefined;
  // Pagina até 4 páginas (1000 eventos) para não truncar em silêncio nos 250.
  for (let page = 0; page < 4; page += 1) {
    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      ...(pageToken ? { pageToken } : {}),
    });
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null) as { items?: Array<Record<string, unknown>>; nextPageToken?: string; error?: { message?: string } } | null;
    if (!response.ok) {
      const errorMsg = payload?.error?.message || "";
      if (response.status === 403 && (errorMsg.includes("has not been used in project") || errorMsg.includes("disabled"))) {
        throw new GoogleCalendarError("INSUFFICIENT_SCOPE", "A Google Calendar API está desativada neste projeto do Google Cloud. Ative-a em https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview");
      }
      if (response.status === 401 || response.status === 403) {
        throw new GoogleCalendarError(response.status === 403 ? "INSUFFICIENT_SCOPE" : "NOT_CONNECTED", errorMsg || "O Google Calendar recusou a consulta.");
      }
      throw new GoogleCalendarError("API_ERROR", errorMsg || "Não foi possível consultar o Google Calendar.");
    }
    for (const item of payload?.items || []) {
      if (item.status === "cancelled") continue;
      const startData = (item.start || {}) as { dateTime?: string; date?: string };
      const endData = (item.end || {}) as { dateTime?: string; date?: string };
      const start = startData.dateTime || startData.date;
      const end = endData.dateTime || endData.date || start;
      const id = typeof item.id === "string" ? item.id : null;
      const title = typeof item.summary === "string" && item.summary.trim() ? item.summary : "Sem título";
      if (!id || !start) continue;
      const conference = (item.conferenceData || {}) as { entryPoints?: Array<{ entryPointType?: string; uri?: string }> };
      const meetingLink = typeof item.hangoutLink === "string"
        ? item.hangoutLink
        : conference.entryPoints?.find((entry) => entry.entryPointType === "video" && entry.uri)?.uri ?? null;
      events.push({
        id: `google-${id}`,
        title,
        start,
        end: end || start,
        description: typeof item.description === "string" ? item.description : null,
        location: typeof item.location === "string" ? item.location : null,
        htmlLink: typeof item.htmlLink === "string" ? item.htmlLink : null,
        meetingLink,
        allDay: Boolean(startData.date && !startData.dateTime),
        source: "google" as const,
      });
    }
    pageToken = payload?.nextPageToken;
    if (!pageToken) break;
  }
  // Sem filtro por palavra-chave: evento do aluno é evento, mesmo sem
  // "aula/inglês" no título (filtro antigo escondia evento real).
  return events;
}
