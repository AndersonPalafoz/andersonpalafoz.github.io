/**
 * Calendário sem cadastro e sem API: arquivo .ics (RFC 5545) para baixar
 * e link "adicionar ao Google Calendar". Nenhum dado sai do servidor;
 * o aluno decide se importa. Horário em America/Bahia (UTC-3, sem
 * horário de verão) convertido para UTC no .ics.
 */
import { cleanText } from "./http.ts";

export type CalendarEvent = {
  title: string; description?: string; location?: string;
  start: Date; end: Date; uidSeed: string;
};

const pad = (n: number) => String(n).padStart(2, "0");
export function icsUtc(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

export function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;")
    .replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Dobra linhas em 75 octetos (RFC 5545) sem partir caractere UTF-8. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74; // continuação leva 1 espaço
    if (encoder.encode(current + char).length > limit) {
      parts.push(current); current = char;
    } else current += char;
  }
  if (current) parts.push(current);
  return parts.join("\r\n ");
}

function simpleHash(seed: string): string {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function buildIcs(event: CalendarEvent, now: Date = new Date()): string {
  if (!(event.end > event.start)) throw new Error("evento-sem-duracao");
  const uid = `${simpleHash(event.uidSeed)}@andersonpalafoz.vercel.app`;
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "PRODID:-//Anderson Palafoz//Aulas de Ingles//PT-BR",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsUtc(now)}`,
    `DTSTART:${icsUtc(event.start)}`,
    `DTEND:${icsUtc(event.end)}`,
    `SUMMARY:${escapeIcsText(cleanText(event.title, 140))}`,
    ...(event.description
      ? [`DESCRIPTION:${escapeIcsText(cleanText(event.description, 500))}`] : []),
    ...(event.location
      ? [`LOCATION:${escapeIcsText(cleanText(event.location, 160))}`] : []),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: cleanText(event.title, 140),
    dates: `${icsUtc(event.start)}/${icsUtc(event.end)}`,
    ctz: "America/Bahia",
  });
  if (event.description) params.set("details", cleanText(event.description, 500));
  if (event.location) params.set("location", cleanText(event.location, 160));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
