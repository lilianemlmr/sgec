"use client";

import { useMemo } from "react";
import { usePanel } from "@/components/AdminShell";
import { Alert, LoadingBlock } from "@/components/ui";
import { SP_OFFSET, addDays, dateKey, formatLongDate, formatPercent, toNumber } from "@/lib/format";
import type { BookingWithNames, PendingBooking, ReportResponse, Space } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useNow } from "@/lib/useNow";
import {
  ApprovalPanel,
  MetricCard,
  OccupancyPanel,
  TodayPanel,
  UpcomingPanel,
} from "./_dashboard/panels";
import styles from "./_dashboard/page.module.css";

const DAY = 86_400_000;
/** Quantas reservas mostrar no painel "Próximas reservas". */
const UPCOMING_LIMIT = 6;

/** Primeiro dia do mês da chave "YYYY-MM-DD" e primeiro dia do mês seguinte (fim exclusivo). */
function monthRange(todayKey: string) {
  const start = `${todayKey.slice(0, 7)}-01`;
  const end = `${addDays(start, 32).slice(0, 7)}-01`;
  return { start, end };
}

const byStart = (a: BookingWithNames, b: BookingWithNames) =>
  a.start_datetime.localeCompare(b.start_datetime);

const time = (iso: string) => new Date(iso).getTime();

/** "1 reserva" / "3 reservas": escolhe singular ou plural. */
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export default function VisaoGeralPage() {
  const { session } = usePanel();
  const now = useNow();

  // O mês só é conhecido depois de hidratar (precisa do "agora").
  const todayKey = now === null ? null : dateKey(now);
  const month = todayKey ? monthRange(todayKey) : null;

  const pending = useApi<PendingBooking[]>("/bookings/pending");
  const bookings = useApi<BookingWithNames[]>("/bookings");
  const spaces = useApi<Space[]>("/spaces?all=true");
  const report = useApi<ReportResponse>(
    month ? `/reports?start=${month.start}&end=${month.end}` : null,
  );

  // Reservas ativas (pendentes/aprovadas) separadas em "futuras" e "de hoje".
  const agenda = useMemo(() => {
    if (!bookings.data || now === null || !todayKey) return null;
    // Limites do dia de hoje em São Paulo (00:00 de hoje até 00:00 de amanhã, fim exclusivo).
    const dayStart = time(`${todayKey}T00:00:00${SP_OFFSET}`);
    const dayEnd = dayStart + DAY;
    const active = bookings.data.filter((b) => b.status === "PENDING" || b.status === "APPROVED");
    const upcoming = active.filter((b) => time(b.start_datetime) >= now).sort(byStart);
    // "Hoje" = tudo que ocupa algum horário de hoje (inclui reserva que começou ontem e termina hoje).
    const today = active
      .filter((b) => time(b.start_datetime) < dayEnd && time(b.end_datetime) > dayStart)
      .sort(byStart);
    const upcomingApproved = upcoming.filter((b) => b.status === "APPROVED");
    return {
      upcoming: upcoming.slice(0, UPCOMING_LIMIT),
      today,
      approvedCount: upcomingApproved.length,
      approvedToday: upcomingApproved.filter((b) => dateKey(b.start_datetime) === todayKey).length,
    };
  }, [bookings.data, now, todayKey]);

  // Pendentes que começam nos próximos 7 dias (ou cujo início já passou).
  const urgentPending = useMemo(() => {
    if (!pending.data || now === null) return null;
    const limit = now + 7 * DAY;
    return pending.data.filter((b) => time(b.start_datetime) < limit).length;
  }, [pending.data, now]);

  // Ocupação geral do mês = soma das horas reservadas / soma das horas disponíveis.
  const occupancy = useMemo(() => {
    if (!report.data) return null;
    let booked = 0;
    let available = 0;
    for (const row of report.data.occupancy) {
      booked += toNumber(row.horas_reservadas);
      available += toNumber(row.horas_disponiveis);
    }
    return { ratio: available > 0 ? booked / available : 0, available };
  }, [report.data]);

  const activeSpaces = spaces.data?.filter((s) => s.is_active).length ?? null;

  if (now === null || !todayKey || !month) return <LoadingBlock />;

  const firstName = session.user.name.trim().split(/\s+/)[0] || "gestor";
  const pendingCount = pending.data?.length ?? null;

  return (
    <>
      <section className={`welcome-row ${styles.welcome}`}>
        <div>
          <p>Bem-vindo(a) de volta</p>
          <h2>Olá, {firstName}!</h2>
        </div>
        <p className="today">{formatLongDate(now)}</p>
      </section>

      {spaces.error && (
        <Alert tone="error">
          <p>Não foi possível carregar os espaços: {spaces.error}</p>
          <button className="btn btn-secondary btn-sm" type="button" onClick={spaces.reload}>
            Tentar de novo
          </button>
        </Alert>
      )}

      <section className={`metrics-grid ${styles.metrics}`} aria-label="Resumo administrativo">
        <MetricCard
          label="Reservas pendentes"
          icon="approvals"
          tone="orange"
          value={pendingCount === null ? null : String(pendingCount)}
          detail={
            urgentPending === null
              ? null
              : urgentPending === 0
                ? "Nenhuma com início próximo"
                : `${urgentPending} ${plural(
                    urgentPending,
                    "começa em até 7 dias ou já passou",
                    "começam em até 7 dias ou já passaram",
                  )}`
          }
          failed={Boolean(pending.error)}
        />
        <MetricCard
          label="Próximas reservas aprovadas"
          icon="checkCircle"
          tone="green"
          value={agenda ? String(agenda.approvedCount) : null}
          detail={
            agenda === null
              ? null
              : agenda.approvedToday === 0
                ? "Nenhuma começa ainda hoje"
                : `${agenda.approvedToday} ${plural(agenda.approvedToday, "começa", "começam")} ainda hoje`
          }
          failed={Boolean(bookings.error)}
        />
        <MetricCard
          label="Espaços ativos"
          icon="building"
          tone="blue"
          value={activeSpaces === null ? null : String(activeSpaces)}
          detail={spaces.data ? `${activeSpaces} de ${spaces.data.length} cadastrados` : null}
          failed={Boolean(spaces.error)}
        />
        <MetricCard
          label="Ocupação do mês"
          icon="chart"
          tone="blue"
          value={occupancy ? formatPercent(occupancy.ratio) : null}
          detail={
            occupancy
              ? occupancy.available > 0
                ? "Horas reservadas ÷ horas disponíveis"
                : "Nenhum horário disponível no mês"
              : null
          }
          failed={Boolean(report.error)}
        />
      </section>

      <section className={`dashboard-grid ${styles.grid}`}>
        <UpcomingPanel bookings={agenda?.upcoming ?? null} source={bookings} />
        <ApprovalPanel count={pendingCount} source={pending} />
      </section>

      <section className={`dashboard-grid ${styles.grid} ${styles.gridEven}`}>
        <TodayPanel
          bookings={agenda?.today ?? null}
          source={bookings}
          label={formatLongDate(now)}
          todayKey={todayKey}
        />
        <OccupancyPanel rows={report.data?.occupancy ?? null} source={report} monthStart={month.start} />
      </section>
    </>
  );
}
