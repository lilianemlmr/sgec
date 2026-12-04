// Funções puras da agenda: semana, faixas de disponibilidade e blocos de reserva.
// Tudo trabalha com chaves "YYYY-MM-DD" e minutos desde 00:00 no fuso de São Paulo.

import { addDays, SP_OFFSET, weekdayOfKey } from "@/lib/format";
import type { Availability, BookingStatus } from "@/lib/types";

const DAY_MS = 86_400_000;

/** Grade padrão: 06:00 às 22:00 (pode crescer se houver algo fora disso). */
export const DEFAULT_START_HOUR = 6;
export const DEFAULT_END_HOUR = 22;

/** Reserva já com os dados que a tela precisa (agenda + nome do solicitante). */
export type AgendaItem = {
  id: number;
  start: string;
  end: string;
  status: BookingStatus;
  userName: string | null;
  notes: string | null;
};

/** Pedaço de uma reserva dentro de um dia (uma reserva pode atravessar a meia-noite). */
export type DaySegment = {
  item: AgendaItem;
  startMin: number;
  endMin: number;
  /** Coluna (raia) usada quando há reservas sobrepostas no mesmo horário. */
  lane: number;
  lanes: number;
};

/** Faixa de disponibilidade de um dia, em minutos. */
export type AvailabilityBand = {
  id: number;
  startMin: number;
  endMin: number;
  external: boolean;
};

export type DayColumn = {
  key: string;
  weekday: number;
  bands: AvailabilityBand[];
  segments: DaySegment[];
};

/** Segunda-feira da semana que contém a data. */
export function mondayOf(key: string): string {
  const weekday = weekdayOfKey(key); // 0 = domingo
  return addDays(key, -((weekday + 6) % 7));
}

/** Diferença em dias entre duas chaves (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY_MS);
}

/** Início do dia (00:00 em São Paulo) em milissegundos. */
const dayStartMs = (key: string) => Date.parse(`${key}T00:00:00${SP_OFFSET}`);

/** "08:30:00" → 510 */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** 510 → "08:30" */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Distribui reservas sobrepostas em raias lado a lado. */
function assignLanes(segments: Omit<DaySegment, "lane" | "lanes">[]): DaySegment[] {
  const sorted = [...segments].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const result: DaySegment[] = [];
  let cluster: DaySegment[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    for (const seg of cluster) seg.lanes = laneEnds.length;
    result.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const seg of sorted) {
    // Grupo novo quando esta reserva começa depois que todas as anteriores terminaram.
    if (seg.startMin >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= seg.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(seg.endMin);
    } else {
      laneEnds[lane] = seg.endMin;
    }
    cluster.push({ ...seg, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, seg.endMin);
  }
  closeCluster();
  return result;
}

/** Monta as 7 colunas (segunda a domingo) com disponibilidade e reservas. */
export function buildWeek(monday: string, availability: Availability[], items: AgendaItem[]): DayColumn[] {
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(monday, i);
    const weekday = weekdayOfKey(key);
    const start = dayStartMs(key);
    const end = start + DAY_MS;

    const bands = availability
      .filter((a) => a.day_of_week === weekday)
      .map((a) => ({
        id: a.id,
        startMin: timeToMinutes(a.start_time),
        endMin: timeToMinutes(a.end_time),
        external: a.is_external_allowed,
      }))
      .sort((a, b) => a.startMin - b.startMin);

    // Recorta cada reserva para a parte que cai neste dia.
    const pieces = items.flatMap((item) => {
      const s = Math.max(Date.parse(item.start), start);
      const e = Math.min(Date.parse(item.end), end);
      if (s >= e) return [];
      return [{ item, startMin: Math.round((s - start) / 60_000), endMin: Math.round((e - start) / 60_000) }];
    });

    return { key, weekday, bands, segments: assignLanes(pieces) };
  });
}

/** Intervalo de horas da grade: 06–22, ampliado se houver reserva/disponibilidade fora. */
export function hourRange(days: DayColumn[]): { startHour: number; endHour: number } {
  let startHour = DEFAULT_START_HOUR;
  let endHour = DEFAULT_END_HOUR;
  for (const day of days) {
    for (const r of [...day.bands, ...day.segments]) {
      startHour = Math.min(startHour, Math.floor(r.startMin / 60));
      endHour = Math.max(endHour, Math.ceil(r.endMin / 60));
    }
  }
  return { startHour, endHour };
}

/** "30/11" a partir de "2026-11-30" */
export const dayMonth = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;
