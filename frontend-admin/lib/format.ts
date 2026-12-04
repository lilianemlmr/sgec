// Formatação e rótulos em português. Tudo exibido no fuso America/Sao_Paulo.

import type { BookingStatus, SpaceType } from "./types";

export const TIME_ZONE = "America/Sao_Paulo";
/** O Brasil não tem horário de verão desde 2019: São Paulo é sempre -03:00. */
export const SP_OFFSET = "-03:00";

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const shortDateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "short",
});
const timeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const weekdayFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, weekday: "long" });
const longDateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "2-digit",
  month: "long",
});
const keyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const monthFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });

const toDate = (value: string | number | Date) => (value instanceof Date ? value : new Date(value));

/** 02/12/2026 */
export const formatDate = (value: string | number | Date) => dateFmt.format(toDate(value));
/** 02 de dez. */
export const formatShortDate = (value: string | number | Date) =>
  shortDateFmt.format(toDate(value)).replace(".", "");
/** 14:00 */
export const formatTime = (value: string | number | Date) => timeFmt.format(toDate(value));
/** 02/12/2026 14:00 */
export const formatDateTime = (value: string | number | Date) =>
  `${formatDate(value)} ${formatTime(value)}`;
/** quarta-feira */
export const formatWeekday = (value: string | number | Date) => weekdayFmt.format(toDate(value));
/** Quarta-feira, 02 de dezembro */
export const formatLongDate = (value: string | number | Date) => capitalize(longDateFmt.format(toDate(value)));
/** "2026-11-01" (primeiro dia do mês) → "novembro de 2026" */
export const formatMonth = (isoDate: string) => capitalize(monthFmt.format(new Date(`${isoDate.slice(0, 10)}T12:00:00Z`)));

/** 02/12/2026 · 14:00–16:00 (ou com as duas datas se terminar em outro dia) */
export function formatRange(start: string, end: string): string {
  if (dateKey(start) === dateKey(end)) {
    return `${formatDate(start)} · ${formatTime(start)}–${formatTime(end)}`;
  }
  return `${formatDateTime(start)} → ${formatDateTime(end)}`;
}

/** Chave "YYYY-MM-DD" da data em São Paulo. */
export const dateKey = (value: string | number | Date) => keyFmt.format(toDate(value));

/** Monta o ISO com fuso que a API espera: ("2026-12-18", "16:00") → "2026-12-18T16:00:00-03:00" */
export const toApiDateTime = (date: string, time: string) => `${date}T${time.slice(0, 5)}:00${SP_OFFSET}`;

/** Soma dias a uma chave "YYYY-MM-DD" e devolve outra chave. */
export function addDays(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Dia da semana (0 = domingo) de uma chave "YYYY-MM-DD". */
export const weekdayOfKey = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();

/** Duração em horas entre dois ISO. */
export const durationHours = (start: string, end: string) =>
  (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000;

/** "08:00:00" → "08:00" */
export const hhmm = (time: string) => time.slice(0, 5);

/** "13.50" → 13.5 ; null → 0 */
export const toNumber = (value: string | number | null | undefined) => {
  const n = typeof value === "number" ? value : Number.parseFloat(value ?? "");
  return Number.isFinite(n) ? n : 0;
};

/** 13.5 → "13,5 h" */
export const formatHours = (value: number) =>
  `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;

/** 0.0275 → "2,8%" */
export const formatPercent = (ratio: number) =>
  `${(ratio * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Ana Pereira" → "AP" */
export function initials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : (parts[0][1] ?? "");
  return (first + last).toUpperCase();
}

/** Remove acentos e caixa para buscas. */
export const normalize = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Pendente",
  APPROVED: "Aprovada",
  REJECTED: "Recusada",
  CANCELLED: "Cancelada",
};

/** Cor do selo .status (classes em globals.css). */
export const STATUS_TONE: Record<BookingStatus, "orange" | "green" | "red" | "gray"> = {
  PENDING: "orange",
  APPROVED: "green",
  REJECTED: "red",
  CANCELLED: "gray",
};

export const SPACE_TYPE_LABEL: Record<SpaceType, string> = {
  COWORKING: "Coworking",
  LAB: "Laboratório",
  MEETING_ROOM: "Sala de reunião",
};

export const SPACE_TYPES: SpaceType[] = ["COWORKING", "LAB", "MEETING_ROOM"];

export const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const DAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "12345678909" → "123.456.789-09" ; "11222333000181" → "11.222.333/0001-81" */
export function formatDocument(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return value || "—";
}

export const ROLE_LABEL: Record<"ADMIN" | "CLIENT" | "RECEPTION", string> = {
  ADMIN: "Administrador",
  CLIENT: "Solicitante",
  RECEPTION: "Recepção",
};
