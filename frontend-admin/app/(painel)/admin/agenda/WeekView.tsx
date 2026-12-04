"use client";

import type { CSSProperties } from "react";
import { DAY_NAMES, DAY_SHORT, formatTime, STATUS_LABEL } from "@/lib/format";
import { dayMonth, minutesToTime, type DayColumn, type DaySegment } from "./agenda";
import styles from "./page.module.css";

type Props = {
  days: DayColumn[];
  startHour: number;
  endHour: number;
  todayKey: string;
  /** Minutos desde 00:00 de hoje (para a linha do "agora"). */
  nowMinutes: number;
  onSelect: (bookingId: number) => void;
};

/** Agenda da semana: grade (telas largas) e lista por dia (celular). */
export function WeekView(props: Props) {
  return (
    <>
      <WeekGrid {...props} />
      <DayList {...props} />
    </>
  );
}

// -----------------------------------------------------------------------------
// Grade semanal
// -----------------------------------------------------------------------------

function WeekGrid({ days, startHour, endHour, todayKey, nowMinutes, onSelect }: Props) {
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const totalMin = (endHour - startHour) * 60;

  // Posição vertical em % dentro da coluna do dia.
  const position = (startMin: number, endMin: number): CSSProperties => {
    const top = Math.max(startMin - startHour * 60, 0);
    const bottom = Math.min(endMin - startHour * 60, totalMin);
    return { top: `${(top / totalMin) * 100}%`, height: `${((bottom - top) / totalMin) * 100}%` };
  };

  const nowInRange = nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60;

  return (
    <div className={styles.gridScroll}>
      <div className={styles.grid} style={{ "--hours": hours.length } as CSSProperties}>
        {/* Cabeçalho */}
        <div className={styles.corner} />
        {days.map((day) => (
          <div
            key={day.key}
            className={`${styles.dayHeader} ${day.key === todayKey ? styles.today : ""}`}
            aria-current={day.key === todayKey ? "date" : undefined}
          >
            <span>{DAY_SHORT[day.weekday]}</span>
            <strong>{dayMonth(day.key)}</strong>
          </div>
        ))}

        {/* Coluna das horas */}
        <div className={styles.hoursCol}>
          {hours.map((h) => (
            <span key={h} className={styles.hourLabel}>
              {String(h).padStart(2, "0")}:00
            </span>
          ))}
        </div>

        {/* Colunas dos dias */}
        {days.map((day) => (
          <div key={day.key} className={`${styles.dayCol} ${day.key === todayKey ? styles.todayCol : ""}`}>
            {day.bands.map((band) => (
              <div
                key={band.id}
                className={`${styles.band} ${band.external ? styles.bandExternal : styles.bandInternal}`}
                style={position(band.startMin, band.endMin)}
                title={`${band.external ? "Aberto a clientes" : "Só uso interno"}: ${minutesToTime(band.startMin)}–${minutesToTime(band.endMin)}`}
              />
            ))}

            {day.segments.map((seg) => (
              <BookingBlock
                key={`${seg.item.id}-${day.key}`}
                segment={seg}
                style={{
                  ...position(seg.startMin, seg.endMin),
                  left: `calc(${(seg.lane / seg.lanes) * 100}% + 2px)`,
                  width: `calc(${100 / seg.lanes}% - 4px)`,
                }}
                onSelect={onSelect}
              />
            ))}

            {day.key === todayKey && nowInRange && (
              <div className={styles.nowLine} style={{ top: `${((nowMinutes - startHour * 60) / totalMin) * 100}%` }} aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function BookingBlock({
  segment,
  style,
  onSelect,
}: {
  segment: DaySegment;
  style: CSSProperties;
  onSelect: (id: number) => void;
}) {
  const { item } = segment;
  const tone = item.status === "PENDING" ? styles.pending : styles.approved;
  const time = `${formatTime(item.start)}–${formatTime(item.end)}`;
  const who = item.userName ?? "Solicitante";
  const description = `${time} · ${who} · ${STATUS_LABEL[item.status]}`;
  // Blocos de até 45 min não cabem em duas linhas: horário e nome ficam lado a lado.
  const compact = segment.endMin - segment.startMin <= 45;

  return (
    <button
      type="button"
      className={`${styles.block} ${tone} ${compact ? styles.compact : ""}`}
      style={style}
      title={description}
      aria-label={`Reserva ${description}. Ver detalhes`}
      onClick={() => onSelect(item.id)}
    >
      <strong>{time}</strong>
      <span>{who}</span>
    </button>
  );
}

// -----------------------------------------------------------------------------
// Lista por dia (celular)
// -----------------------------------------------------------------------------

function DayList({ days, todayKey, onSelect }: Props) {
  return (
    <div className={styles.dayList}>
      {days.map((day) => {
        // Na lista cada reserva aparece uma vez por dia, em ordem de horário.
        const segments = [...day.segments].sort((a, b) => a.startMin - b.startMin);
        return (
          <section key={day.key} className={`${styles.listDay} ${day.key === todayKey ? styles.listToday : ""}`}>
            <header className={styles.listHeader}>
              <strong>
                {DAY_NAMES[day.weekday]}, {dayMonth(day.key)}
                {day.key === todayKey && <span className={styles.todayTag}>Hoje</span>}
              </strong>
              <span className="muted">
                {day.bands.length === 0
                  ? "Fechado"
                  : day.bands
                      .map(
                        (b) =>
                          `${minutesToTime(b.startMin)}–${minutesToTime(b.endMin)}${b.external ? "" : " (só interno)"}`,
                      )
                      .join(" · ")}
              </span>
            </header>

            {segments.length === 0 ? (
              <p className={styles.listEmpty}>Sem reservas</p>
            ) : (
              <ul className={styles.listItems}>
                {segments.map((seg) => (
                  <li key={seg.item.id}>
                    <button
                      type="button"
                      className={`${styles.listItem} ${seg.item.status === "PENDING" ? styles.pending : styles.approved}`}
                      onClick={() => onSelect(seg.item.id)}
                      aria-label={`Reserva ${formatTime(seg.item.start)}–${formatTime(seg.item.end)} · ${seg.item.userName ?? "Solicitante"} · ${STATUS_LABEL[seg.item.status]}. Ver detalhes`}
                    >
                      <strong>
                        {formatTime(seg.item.start)}–{formatTime(seg.item.end)}
                      </strong>
                      <span>{seg.item.userName ?? "Solicitante"}</span>
                      <em>{STATUS_LABEL[seg.item.status]}</em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
