"use client";

import { Tag } from "@/components/ui";
import { Icon } from "@/components/Icon";
import {
  SPACE_TYPE_LABEL,
  dateKey,
  durationHours,
  formatDateTime,
  formatHours,
  formatRange,
  initials,
} from "@/lib/format";
import type { PendingBooking } from "@/lib/types";
import styles from "./page.module.css";

type Props = {
  booking: PendingBooking;
  /** Timestamp atual (null antes de hidratar: os avisos de data não aparecem). */
  now: number | null;
  selected: boolean;
  /** Ação em andamento neste card (desabilita os botões). */
  busy: "approve" | "reject" | null;
  /** Bloqueia todas as ações (ex.: aprovação em lote rodando). */
  locked: boolean;
  onToggle: () => void;
  onApprove: () => void;
  onReject: () => void;
  onHistory: () => void;
};

/** Aviso de data: início já passou (vermelho) ou é hoje (laranja). */
function TimingTag({ start, now }: { start: string; now: number | null }) {
  if (now === null) return null;
  if (new Date(start).getTime() <= now) return <Tag tone="red">Horário já passou</Tag>;
  if (dateKey(start) === dateKey(now)) return <Tag tone="orange">Começa hoje</Tag>;
  return null;
}

/** Card de uma solicitação pendente. */
export function PendingCard({
  booking,
  now,
  selected,
  busy,
  locked,
  onToggle,
  onApprove,
  onReject,
  onHistory,
}: Props) {
  const disabled = locked || busy !== null;
  const hours = durationHours(booking.start_datetime, booking.end_datetime);

  return (
    <article className={`card card-tipo ${selected ? styles.selected : ""}`} data-tipo={booking.space_type}>
      <header className="card-header">
        <div className={styles.headerMain}>
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            disabled={disabled}
            aria-label={`Selecionar solicitação de ${booking.user_name} para ${booking.space_name}`}
          />
          <div>
            <h3>{booking.space_name}</h3>
            <span className={styles.spaceType}>{SPACE_TYPE_LABEL[booking.space_type]}</span>
          </div>
        </div>
        <div className={styles.tags}>
          <TimingTag start={booking.start_datetime} now={now} />
        </div>
      </header>

      <div className={styles.person}>
        <span className="small-avatar">{initials(booking.user_name)}</span>
        <div style={{ minWidth: 0 }}>
          <strong>{booking.user_name}</strong>
          <small title={booking.user_email}>{booking.user_email}</small>
        </div>
      </div>

      <dl className={styles.info}>
        <dt>Empresa</dt>
        <dd>{booking.company_name ?? "Pessoa física"}</dd>
        <dt>Período</dt>
        <dd>{formatRange(booking.start_datetime, booking.end_datetime)}</dd>
        <dt>Duração</dt>
        <dd>{formatHours(hours)}</dd>
        <dt>Solicitado em</dt>
        <dd>{formatDateTime(booking.created_at)}</dd>
        {booking.equipamentos && booking.equipamentos.length > 0 && (
          <>
            <dt>Equipamentos</dt>
            <dd>{booking.equipamentos.map((item) => `${item.quantity}× ${item.name}`).join(", ")}</dd>
          </>
        )}
      </dl>

      {booking.notes ? (
        <div className={styles.notes}>{booking.notes}</div>
      ) : (
        <span className={styles.noNotes}>Sem observações do solicitante.</span>
      )}

      <footer className={`card-footer ${styles.actions}`}>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onHistory} disabled={locked}>
          <Icon name="history" />
          Ver histórico
        </button>
        <button className="btn btn-danger-ghost btn-sm" type="button" onClick={onReject} disabled={disabled}>
          <Icon name="xCircle" />
          Recusar
        </button>
        <button className="btn btn-success btn-sm" type="button" onClick={onApprove} disabled={disabled}>
          <Icon name="check" />
          {busy === "approve" ? "Aprovando..." : "Aprovar"}
        </button>
      </footer>
    </article>
  );
}