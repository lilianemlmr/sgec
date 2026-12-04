"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { EmptyState, ErrorBlock, LoadingBlock, StatusBadge } from "@/components/ui";
import {
  dateKey,
  formatHours,
  formatMonth,
  formatPercent,
  formatShortDate,
  formatTime,
  initials,
  toNumber,
} from "@/lib/format";
import type { BookingWithNames, OccupancyRow } from "@/lib/types";
import styles from "./page.module.css";

// -----------------------------------------------------------------------------
// Cartão de métrica
// -----------------------------------------------------------------------------

export type MetricTone = "orange" | "blue" | "green";

/** Um cartão do resumo. `value` null = ainda carregando; `failed` = erro na API. */
export function MetricCard({
  label,
  icon,
  tone,
  value,
  detail,
  failed,
}: {
  label: string;
  icon: IconName;
  tone: MetricTone;
  value: string | null;
  detail: string | null;
  failed: boolean;
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}>
        <Icon name={icon} />
      </div>
      <div className="metric-copy">
        <span>{label}</span>
        <strong className={styles.metricValue}>{failed ? "—" : (value ?? "…")}</strong>
      </div>
      <p className={failed ? "metric-detail" : `metric-detail ${tone}`}>
        {failed ? "Não foi possível carregar" : (detail ?? "Carregando...")}
      </p>
    </article>
  );
}

// -----------------------------------------------------------------------------
// Estado comum dos painéis (carregando / erro)
// -----------------------------------------------------------------------------

type Loadable = { loading: boolean; error?: string; reload: () => void };

/** Devolve o bloco de carregando/erro, ou null quando os dados estão prontos. */
function panelState(source: Loadable, hasData: boolean) {
  if (source.error && !hasData) return <ErrorBlock message={source.error} onRetry={source.reload} />;
  if (!hasData) return <LoadingBlock />;
  return null;
}

// -----------------------------------------------------------------------------
// Próximas reservas
// -----------------------------------------------------------------------------

export function UpcomingPanel({
  bookings,
  source,
}: {
  bookings: BookingWithNames[] | null;
  source: Loadable;
}) {
  const state = panelState(source, bookings !== null);

  return (
    <article className="panel recent-panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Agenda</p>
          <h3>Próximas reservas</h3>
        </div>
        <Link className={styles.panelLink} href="/admin/reservas">
          Ver todas
        </Link>
      </div>

      {state ??
        (bookings && bookings.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Nenhuma reserva futura"
            description="Quando houver reservas pendentes ou aprovadas a partir de agora, elas aparecem aqui."
          />
        ) : (
          <div className="reservation-list">
            {bookings?.map((booking) => {
              // Pendentes levam para a fila de aprovação; as demais para a lista geral.
              const href = booking.status === "PENDING" ? "/admin/aprovacoes" : "/admin/reservas";
              return (
                <div className={`reservation-row ${styles.upcomingRow}`} key={booking.id}>
                  <div className={`reservation-person ${styles.person}`}>
                    <div className="small-avatar" aria-hidden="true">
                      {initials(booking.user_name)}
                    </div>
                    <div>
                      <strong title={booking.user_name}>{booking.user_name}</strong>
                      <span title={booking.space_name}>{booking.space_name}</span>
                    </div>
                  </div>
                  <time className={styles.when} dateTime={booking.start_datetime}>
                    {formatShortDate(booking.start_datetime)}, {formatTime(booking.start_datetime)}
                  </time>
                  <StatusBadge status={booking.status} />
                  <Link
                    className={`row-action ${styles.rowLink}`}
                    href={href}
                    aria-label={
                      booking.status === "PENDING"
                        ? `Revisar solicitação de ${booking.user_name} em Aprovações`
                        : `Ver reserva de ${booking.user_name} em Reservas`
                    }
                    title={booking.status === "PENDING" ? "Ir para Aprovações" : "Ir para Reservas"}
                  >
                    <Icon name="chevronRight" />
                  </Link>
                </div>
              );
            })}
          </div>
        ))}
    </article>
  );
}

// -----------------------------------------------------------------------------
// Ação necessária (pendentes)
// -----------------------------------------------------------------------------

export function ApprovalPanel({ count, source }: { count: number | null; source: Loadable }) {
  if (count === null) {
    return <article className="panel approval-panel">{panelState(source, false)}</article>;
  }

  if (count === 0) {
    return (
      <article className="panel approval-panel">
        <div className="approval-symbol">
          <Icon name="checkCircle" />
        </div>
        <p className="panel-kicker">Aprovações</p>
        <h3>Tudo em dia!</h3>
        <p className="approval-description">
          Não há solicitações aguardando sua análise. Novos pedidos aparecem aqui automaticamente.
        </p>
        <Link className="approval-link" href="/admin/reservas">
          Ver todas as reservas
          <Icon name="arrowRight" />
        </Link>
      </article>
    );
  }

  return (
    <article className="panel approval-panel">
      <div className="approval-symbol">
        <Icon name="approvals" />
      </div>
      <p className="panel-kicker">Ação necessária</p>
      <h3>
        Você tem {count} {count === 1 ? "solicitação pendente" : "solicitações pendentes"}
      </h3>
      <p className="approval-description">
        Revise as reservas enviadas pelos clientes e aprove ou recuse cada pedido.
      </p>
      <Link className="approval-link" href="/admin/aprovacoes">
        Revisar solicitações
        <Icon name="arrowRight" />
      </Link>
    </article>
  );
}

// -----------------------------------------------------------------------------
// Hoje
// -----------------------------------------------------------------------------

/** Horário de uma reserva vista no dia `todayKey`: mostra a data quando começa/termina em outro dia. */
function todayTimeLabel(booking: BookingWithNames, todayKey: string) {
  const part = (iso: string) =>
    dateKey(iso) === todayKey ? formatTime(iso) : `${formatShortDate(iso)} ${formatTime(iso)}`;
  return `${part(booking.start_datetime)}–${part(booking.end_datetime)}`;
}

export function TodayPanel({
  bookings,
  source,
  label,
  todayKey,
}: {
  bookings: BookingWithNames[] | null;
  source: Loadable;
  label: string;
  todayKey: string;
}) {
  const state = panelState(source, bookings !== null);

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">{label}</p>
          <h3>Hoje</h3>
        </div>
        <Link className={styles.panelLink} href="/admin/agenda">
          Abrir agenda
        </Link>
      </div>

      {state ??
        (bookings && bookings.length === 0 ? (
          <EmptyState
            icon="clock"
            title="Dia livre"
            description="Nenhuma reserva pendente ou aprovada para hoje."
          />
        ) : (
          <ul className={styles.todayList}>
            {bookings?.map((booking) => (
              <li className={styles.todayItem} key={booking.id}>
                <span className={styles.todayTime}>{todayTimeLabel(booking, todayKey)}</span>
                <div className={styles.todayInfo}>
                  <strong title={booking.space_name}>{booking.space_name}</strong>
                  <span title={booking.user_name}>{booking.user_name}</span>
                </div>
                <StatusBadge status={booking.status} />
              </li>
            ))}
          </ul>
        ))}
    </article>
  );
}

// -----------------------------------------------------------------------------
// Ocupação por espaço no mês
// -----------------------------------------------------------------------------

/** Taxa calculada no front (horas reservadas / horas disponíveis). */
export function occupancyRatio(row: OccupancyRow): number {
  const available = toNumber(row.horas_disponiveis);
  return available > 0 ? toNumber(row.horas_reservadas) / available : 0;
}

export function OccupancyPanel({
  rows,
  source,
  monthStart,
}: {
  rows: OccupancyRow[] | null;
  source: Loadable;
  monthStart: string;
}) {
  const state = panelState(source, rows !== null);

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">{formatMonth(monthStart)}</p>
          <h3>Ocupação por espaço</h3>
        </div>
        <Link className={styles.panelLink} href="/admin/relatorios">
          Relatórios
        </Link>
      </div>

      {state ??
        (rows && rows.length === 0 ? (
          <EmptyState
            icon="building"
            title="Sem dados de ocupação"
            description="Cadastre horários de disponibilidade nos espaços para calcular a ocupação."
          />
        ) : (
          <ul className={styles.occupancyList}>
            {rows?.map((row) => {
              const ratio = occupancyRatio(row);
              const available = toNumber(row.horas_disponiveis);
              // Reserva interna fora da janela pode passar de 100%: a barra para no limite.
              const percent = Math.min(100, Math.round(ratio * 100));
              // Verde abaixo de 70%; laranja a partir disso (espaço perto de lotar).
              const tone = ratio >= 0.7 ? "orange" : "green";
              return (
                <li key={row.space_id}>
                  <div className={styles.occupancyHead}>
                    <span className={styles.occupancyName} title={row.space_name}>
                      {row.space_name}
                    </span>
                    <strong>{formatPercent(ratio)}</strong>
                  </div>
                  <div
                    className={`bar ${tone}`}
                    role="progressbar"
                    aria-label={`Ocupação de ${row.space_name}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-valuetext={formatPercent(ratio)}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <span className={styles.occupancySub}>
                    {available > 0
                      ? `${formatHours(toNumber(row.horas_reservadas))} reservadas de ${formatHours(available)} disponíveis`
                      : "Sem horários de disponibilidade neste mês"}
                  </span>
                </li>
              );
            })}
          </ul>
        ))}
    </article>
  );
}
