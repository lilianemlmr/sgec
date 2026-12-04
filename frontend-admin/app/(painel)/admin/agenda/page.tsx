"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { Alert, EmptyState, ErrorBlock, LoadingBlock, Modal, StatusBadge } from "@/components/ui";
import { addDays, dateKey, formatDate, formatRange, SP_OFFSET } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { useNow } from "@/lib/useNow";
import type { Booking, BookingWithNames, CatalogSpace, ScheduleSlot, SpaceDetail } from "@/lib/types";
import { buildWeek, daysBetween, hourRange, mondayOf, type AgendaItem } from "./agenda";
import { NewBookingModal } from "./NewBookingModal";
import { WeekView } from "./WeekView";
import styles from "./page.module.css";

export default function AgendaPage() {
  const now = useNow();
  const spaces = useApi<CatalogSpace[]>("/spaces");

  // Espera saber a data de hoje (só existe no navegador).
  if (now === null || spaces.loading) return <LoadingBlock label="Carregando agenda..." />;
  if (spaces.error) return <ErrorBlock message={spaces.error} onRetry={spaces.reload} />;
  if (!spaces.data || spaces.data.length === 0) {
    return (
      <EmptyState
        icon="building"
        title="Nenhum espaço ativo"
        description="Cadastre ou reative um espaço para ver a agenda."
        action={
          <Link className="btn btn-primary" href="/admin/espacos">
            Ir para Espaços
          </Link>
        }
      />
    );
  }

  return <Agenda now={now} spaces={spaces.data} />;
}

function Agenda({ now, spaces }: { now: number; spaces: CatalogSpace[] }) {
  const { toast, refreshPending } = usePanel();

  const todayKey = dateKey(now);
  const currentMonday = mondayOf(todayKey);

  // Estado: só o que o usuário escolhe. O resto é derivado.
  const [chosenSpaceId, setChosenSpaceId] = useState<number | null>(null);
  const [weekOffset, setWeekOffset] = useState(0); // 0 = semana atual
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  // Se o espaço escolhido sumiu da lista (desativado), volta para o primeiro.
  const space = spaces.find((s) => s.id === chosenSpaceId) ?? spaces[0];
  const monday = addDays(currentMonday, weekOffset * 7);
  const sunday = addDays(monday, 6);

  const from = encodeURIComponent(`${monday}T00:00:00${SP_OFFSET}`);
  const to = encodeURIComponent(`${addDays(monday, 7)}T00:00:00${SP_OFFSET}`);

  const detail = useApi<SpaceDetail>(`/spaces/${space.id}`);
  const schedule = useApi<ScheduleSlot[]>(`/spaces/${space.id}/schedule?from=${from}&to=${to}`);
  // Só para descobrir nome do solicitante e observações (cruzando pelo id).
  const bookings = useApi<BookingWithNames[]>("/bookings");

  const bookingsById = useMemo(() => new Map((bookings.data ?? []).map((b) => [b.id, b])), [bookings.data]);

  const items = useMemo<AgendaItem[]>(
    () =>
      (schedule.data ?? []).map((slot) => {
        const full = bookingsById.get(slot.booking_id);
        return {
          id: slot.booking_id,
          start: slot.start_datetime,
          end: slot.end_datetime,
          status: slot.status,
          userName: full?.user_name ?? null,
          notes: full?.notes ?? null,
        };
      }),
    [schedule.data, bookingsById],
  );

  const days = useMemo(
    () => buildWeek(monday, detail.data?.availability ?? [], items),
    [monday, detail.data, items],
  );
  const { startHour, endHour } = hourRange(days);

  // Minutos desde 00:00 de hoje em São Paulo.
  const nowMinutes = Math.floor((now - Date.parse(`${todayKey}T00:00:00${SP_OFFSET}`)) / 60_000);

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const pendingCount = items.filter((i) => i.status === "PENDING").length;

  const reloadSchedule = schedule.reload;
  const reloadBookings = bookings.reload;
  const closeDetail = () => setSelectedId(null);
  const closeCreate = () => setCreating(false);

  function handleCreated(booking: Booking) {
    setCreating(false);
    toast("Reserva criada com sucesso.", "success");
    // Mostra a semana e o espaço da nova reserva.
    const key = dateKey(booking.start_datetime);
    setChosenSpaceId(booking.space_id);
    setWeekOffset(daysBetween(currentMonday, mondayOf(key)) / 7);
    reloadSchedule();
    reloadBookings();
    refreshPending();
  }

  // Data sugerida no formulário: hoje, se estiver na semana exibida (ou se ela já passou);
  // numa semana futura, a segunda-feira.
  const defaultDate = monday > todayKey ? monday : todayKey;

  const loading = schedule.loading || detail.loading;
  const error = schedule.error ?? detail.error;

  return (
    <>
      <div className="toolbar">
        <select
          className={`select ${styles.spaceSelect}`}
          aria-label="Espaço"
          value={space.id}
          onChange={(e) => {
            setChosenSpaceId(Number(e.target.value));
            setSelectedId(null);
          }}
        >
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <div className={styles.weekNav}>
          <button className="btn btn-secondary btn-sm" type="button" aria-label="Semana anterior" onClick={() => setWeekOffset((w) => w - 1)}>
            <Icon name="chevronLeft" />
          </button>
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
            Hoje
          </button>
          <button className="btn btn-secondary btn-sm" type="button" aria-label="Próxima semana" onClick={() => setWeekOffset((w) => w + 1)}>
            <Icon name="chevronRight" />
          </button>
          <span className={styles.weekLabel}>
            {formatDate(`${monday}T12:00:00${SP_OFFSET}`)} a {formatDate(`${sunday}T12:00:00${SP_OFFSET}`)}
          </span>
        </div>

        <div className="toolbar-spacer" />

        <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>
          <Icon name="plus" />
          Nova reserva
        </button>
      </div>

      <div className={styles.legend}>
        <span><i className={styles.swatchExternal} /> Aberto a clientes</span>
        <span><i className={styles.swatchInternal} /> Só uso interno</span>
        <span><i className={styles.swatchApproved} /> Reserva aprovada</span>
        <span><i className={styles.swatchPending} /> Aguardando aprovação</span>
        <span className="muted">Horários sem cor: espaço fechado.</span>
      </div>

      {bookings.error && (
        <Alert tone="warn">
          Não foi possível carregar os nomes dos solicitantes ({bookings.error}).{" "}
          <button className="btn btn-ghost btn-sm" type="button" onClick={reloadBookings}>
            Tentar de novo
          </button>
        </Alert>
      )}

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="panel-kicker">{space.name}</p>
            <h3>
              {loading
                ? "Carregando semana..."
                : items.length === 0
                  ? "Nenhuma reserva nesta semana"
                  : `${items.length} ${items.length === 1 ? "reserva" : "reservas"} na semana`}
            </h3>
          </div>
          {!loading && pendingCount > 0 && (
            <Link className="btn btn-ghost btn-sm" href="/admin/aprovacoes">
              {pendingCount} {pendingCount === 1 ? "pendente" : "pendentes"}
              <Icon name="arrowRight" />
            </Link>
          )}
        </div>

        {loading ? (
          <LoadingBlock label="Carregando semana..." />
        ) : error ? (
          <ErrorBlock
            message={error}
            onRetry={() => {
              schedule.reload();
              detail.reload();
              bookings.reload();
            }}
          />
        ) : (
          <WeekView
            days={days}
            startHour={startHour}
            endHour={endHour}
            todayKey={todayKey}
            nowMinutes={nowMinutes}
            onSelect={setSelectedId}
          />
        )}
      </section>

      {selected && (
        <Modal
          title="Detalhes da reserva"
          subtitle={`Reserva #${selected.id}`}
          onClose={closeDetail}
          footer={
            <>
              {selected.status === "PENDING" && (
                <Link className="btn btn-primary" href="/admin/aprovacoes">
                  Ir para aprovações
                  <Icon name="arrowRight" />
                </Link>
              )}
              <button className="btn btn-secondary" type="button" onClick={closeDetail}>
                Fechar
              </button>
            </>
          }
        >
          <dl className="detail-list">
            <dt>Espaço</dt>
            <dd>{space.name}</dd>
            <dt>Solicitante</dt>
            <dd>{selected.userName ?? (bookings.loading ? "Carregando..." : "Não identificado")}</dd>
            <dt>Período</dt>
            <dd>{formatRange(selected.start, selected.end)}</dd>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={selected.status} />
            </dd>
            <dt>Observações</dt>
            <dd>{selected.notes || <span className="muted">Nenhuma</span>}</dd>
          </dl>
        </Modal>
      )}

      {creating && (
        <NewBookingModal
          spaces={spaces}
          defaultSpaceId={space.id}
          defaultDate={defaultDate}
          minDate={todayKey}
          onClose={closeCreate}
          onCreated={handleCreated}
        />
      )}
    </>
  );
}
