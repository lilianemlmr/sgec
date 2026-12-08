"use client";

import { useState } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { Alert, ErrorBlock, Field, LoadingBlock, Modal, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { STATUS_LABEL, durationHours, formatDateTime, formatHours, formatLongDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Booking, BookingHistoryEntry, BookingWithNames } from "@/lib/types";
import styles from "./page.module.css";

type Mode = "view" | "reject" | "cancel";
type Action = "approve" | "reject" | "cancel";

const SUCCESS: Record<Action, string> = {
  approve: "Reserva aprovada.",
  reject: "Reserva recusada.",
  cancel: "Reserva cancelada.",
};

/**
 * Detalhes de uma reserva + histórico + ações do gestor.
 * `now` vem de useNow() (null antes de hidratar).
 */
export function BookingDetailsModal({
  booking,
  now,
  onClose,
  onChanged,
}: {
  booking: BookingWithNames;
  now: number | null;
  onClose: () => void;
  /** Chamado com a reserva atualizada depois de aprovar/recusar/cancelar. */
  onChanged: (updated: Booking) => void;
}) {
  const { toast, refreshPending } = usePanel();
  const history = useApi<BookingHistoryEntry[]>(`/bookings/${booking.id}/history`);
  const [mode, setMode] = useState<Mode>("view");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isPending = booking.status === "PENDING";
  const startsInFuture = now !== null && new Date(booking.start_datetime).getTime() > now;
  const canCancel = isPending || (booking.status === "APPROVED" && startsInFuture);

  async function run(action: Action) {
    if (action === "reject" && !reason.trim()) {
      setActionError("Informe o motivo da recusa para o solicitante.");
      return;
    }
    setBusy(action);
    setActionError(null);
    try {
      const updated = await api<Booking>(`/bookings/${booking.id}/${action}`, {
        method: "PATCH",
        body: action === "reject" ? { reason: reason.trim() } : undefined,
      });
      toast(SUCCESS[action], "success");
      refreshPending();
      history.reload();
      onChanged(updated);
      setMode("view");
      setReason("");
    } catch (error) {
      const message = errorMessage(error);
      setActionError(message);
      toast(message, "error");
    } finally {
      setBusy(null);
    }
  }

  // Rodapé muda conforme o passo (ver / recusar / confirmar cancelamento)
  let footer;
  if (mode === "reject") {
    footer = (
      <>
        <button className="btn btn-secondary" type="button" disabled={busy !== null} onClick={() => setMode("view")}>
          Voltar
        </button>
        <button className="btn btn-danger" type="button" disabled={busy !== null || !reason.trim()} onClick={() => run("reject")}>
          <Icon name="xCircle" />
          {busy === "reject" ? "Recusando..." : "Confirmar recusa"}
        </button>
      </>
    );
  } else if (mode === "cancel") {
    footer = (
      <>
        <button className="btn btn-secondary" type="button" disabled={busy !== null} onClick={() => setMode("view")}>
          Voltar
        </button>
        <button className="btn btn-danger" type="button" disabled={busy !== null} onClick={() => run("cancel")}>
          <Icon name="close" />
          {busy === "cancel" ? "Cancelando..." : "Sim, cancelar reserva"}
        </button>
      </>
    );
  } else {
    footer = (
      <>
        {canCancel && (
          <button
            className="btn btn-danger-ghost"
            type="button"
            disabled={busy !== null}
            onClick={() => {
              setActionError(null);
              setMode("cancel");
            }}
          >
            Cancelar reserva
          </button>
        )}
        {isPending && (
          <>
            <button
              className="btn btn-danger"
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setActionError(null);
                setMode("reject");
              }}
            >
              <Icon name="xCircle" />
              Recusar
            </button>
            <button className="btn btn-success" type="button" disabled={busy !== null} onClick={() => run("approve")}>
              <Icon name="check" />
              {busy === "approve" ? "Aprovando..." : "Aprovar"}
            </button>
          </>
        )}
        <button className="btn btn-secondary" type="button" disabled={busy !== null} onClick={onClose}>
          Fechar
        </button>
      </>
    );
  }

  return (
    <Modal
      title={`Reserva #${booking.id}`}
      subtitle={`${booking.space_name} · ${formatLongDate(booking.start_datetime)}`}
      size="lg"
      onClose={busy ? () => {} : onClose}
      footer={footer}
    >
      {actionError && <Alert tone="error">{actionError}</Alert>}

      {mode === "reject" && (
        <div className={styles.actionBox}>
          <Field label="Motivo da recusa (obrigatório)" hint="O solicitante verá este texto.">
            <textarea
              className="textarea"
              value={reason}
              autoFocus
              maxLength={500}
              placeholder="Ex.: o espaço estará em manutenção nesse horário."
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
      )}

      {mode === "cancel" && (
        <Alert tone="warn">
          Tem certeza que deseja cancelar esta reserva de <strong>{booking.user_name}</strong>? O horário ficará livre
          para outras reservas e essa ação não pode ser desfeita.
        </Alert>
      )}

      {isPending && now !== null && !startsInFuture && mode === "view" && (
        <Alert tone="warn">
          O horário desta reserva já passou. Ela ainda está pendente: o ideal é recusá-la ou cancelá-la em vez de
          aprovar.
        </Alert>
      )}

      {booking.status === "APPROVED" && now !== null && !startsInFuture && mode === "view" && (
        <Alert tone="info">Esta reserva já começou ou terminou, por isso não pode mais ser cancelada.</Alert>
      )}

      <dl className="detail-list">
        <dt>Status</dt>
        <dd>
          <StatusBadge status={booking.status} />
        </dd>
        <dt>Espaço</dt>
        <dd>{booking.space_name}</dd>
        <dt>Solicitante</dt>
        <dd>{booking.user_name}</dd>
        <dt>Início</dt>
        <dd>{formatDateTime(booking.start_datetime)}</dd>
        <dt>Fim</dt>
        <dd>{formatDateTime(booking.end_datetime)}</dd>
        <dt>Duração</dt>
        <dd>{formatHours(durationHours(booking.start_datetime, booking.end_datetime))}</dd>
        <dt>Equipamentos</dt>
        <dd>
          {booking.equipamentos && booking.equipamentos.length > 0 ? (
            booking.equipamentos.map((item) => `${item.quantity}× ${item.name}`).join(", ")
          ) : (
            <span className="muted">Nenhum equipamento pedido</span>
          )}
        </dd>
        <dt>Observações</dt>
        <dd className={styles.preWrap}>{booking.notes || <span className="muted">Sem observações</span>}</dd>
        {booking.rejection_reason && (
          <>
            <dt>Motivo da recusa</dt>
            <dd className={styles.preWrap}>{booking.rejection_reason}</dd>
          </>
        )}
        <dt>Criada em</dt>
        <dd>{formatDateTime(booking.created_at)}</dd>
        <dt>Atualizada em</dt>
        <dd>{formatDateTime(booking.updated_at)}</dd>
      </dl>

      <h3 className={styles.sectionTitle}>Histórico</h3>
      <HistoryTimeline history={history} />
    </Modal>
  );
}

/** Linha do tempo com as mudanças de status. */
function HistoryTimeline({ history }: { history: ReturnType<typeof useApi<BookingHistoryEntry[]>> }) {
  if (history.error) return <ErrorBlock message={history.error} onRetry={history.reload} />;
  if (!history.data) return <LoadingBlock label="Carregando histórico..." />;
  if (history.data.length === 0) return <p className="muted">Nenhuma alteração registrada.</p>;

  return (
    <ol className={styles.timeline}>
      {history.data.map((entry, index) => (
        <li key={`${entry.changed_at}-${index}`} className={styles.timelineItem}>
          <span className={`${styles.timelineDot} ${styles[`dot-${entry.new_status}`] ?? ""}`} aria-hidden="true" />
          <div className={styles.timelineHead}>
            {entry.old_status ? (
              <>
                <span className="muted">{STATUS_LABEL[entry.old_status]}</span>
                <Icon name="arrowRight" className={styles.timelineArrow} />
                <StatusBadge status={entry.new_status} />
              </>
            ) : (
              <>
                <strong>Reserva criada</strong>
                <StatusBadge status={entry.new_status} />
              </>
            )}
          </div>
          <p className={styles.timelineMeta}>
            {formatDateTime(entry.changed_at)}
            {entry.changed_by ? ` · por ${entry.changed_by}` : ""}
          </p>
          {entry.reason && <p className={styles.timelineReason}>Motivo: {entry.reason}</p>}
        </li>
      ))}
    </ol>
  );
}