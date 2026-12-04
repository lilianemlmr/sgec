"use client";

import { EmptyState, ErrorBlock, LoadingBlock, Modal, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { formatDateTime } from "@/lib/format";
import type { BookingHistoryEntry, PendingBooking } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import styles from "./page.module.css";

type Props = {
  booking: PendingBooking;
  onClose: () => void;
};

/** Modal com a linha do tempo de mudanças de status da reserva. */
export function HistoryModal({ booking, onClose }: Props) {
  const { data, error, loading, reload } = useApi<BookingHistoryEntry[]>(
    `/bookings/${booking.booking_id}/history`,
  );

  let content;
  if (loading && !data) content = <LoadingBlock label="Carregando histórico..." />;
  else if (error) content = <ErrorBlock message={error} onRetry={reload} />;
  else if (!data || data.length === 0)
    content = <EmptyState icon="history" title="Nenhuma alteração registrada" />;
  else
    content = (
      <ol className={styles.timeline}>
        {data.map((entry, index) => (
          <li key={`${entry.changed_at}-${index}`} className={styles.timelineItem}>
            <div className={styles.timelineHead}>
              {entry.old_status ? (
                <>
                  <StatusBadge status={entry.old_status} />
                  <Icon name="arrowRight" />
                </>
              ) : (
                <span>Solicitação criada como</span>
              )}
              <StatusBadge status={entry.new_status} />
            </div>
            <p className={styles.timelineMeta}>
              {formatDateTime(entry.changed_at)} · por {entry.changed_by ?? "sistema"}
            </p>
            {entry.reason && <p className={styles.timelineReason}>Motivo: {entry.reason}</p>}
          </li>
        ))}
      </ol>
    );

  return (
    <Modal
      title="Histórico da solicitação"
      subtitle={`Reserva nº ${booking.booking_id} · ${booking.space_name} · ${booking.user_name}`}
      onClose={onClose}
      footer={
        <button className="btn btn-secondary" type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {content}
    </Modal>
  );
}
