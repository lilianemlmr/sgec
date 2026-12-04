"use client";

import { useMemo } from "react";
import { EmptyState, ErrorBlock, LoadingBlock, Modal, StatusBadge, Tag } from "@/components/ui";
import { STATUS_LABEL, STATUS_TONE, formatDateTime, formatRange } from "@/lib/format";
import type { BookingStatus, BookingWithNames, RequesterRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import styles from "./page.module.css";

/**
 * Modal com todas as reservas de um solicitante.
 * A API não filtra GET /bookings por usuário, então filtramos aqui no front.
 */
export function RequesterBookingsModal({
  requester,
  onClose,
}: {
  requester: RequesterRow;
  onClose: () => void;
}) {
  const { data, error, loading, reload } = useApi<BookingWithNames[]>("/bookings");

  // Reservas do usuário, das mais recentes para as mais antigas.
  const bookings = useMemo(
    () =>
      (data ?? [])
        .filter((b) => b.user_id === requester.user_id)
        .sort((a, b) => b.start_datetime.localeCompare(a.start_datetime)),
    [data, requester.user_id],
  );

  // Quantas reservas há em cada status (para o resumo acima da tabela).
  const statusCounts = useMemo(() => {
    const counts = new Map<BookingStatus, number>();
    for (const b of bookings) counts.set(b.status, (counts.get(b.status) ?? 0) + 1);
    return [...counts.entries()];
  }, [bookings]);

  const subtitle =
    requester.tipo === "EMPRESA" ? `Empresa: ${requester.company_name ?? "—"}` : "Pessoa física";

  return (
    <Modal title={requester.user_name} subtitle={subtitle} onClose={onClose} size="lg">
      {loading && !data ? (
        <LoadingBlock label="Carregando reservas..." />
      ) : error ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : bookings.length === 0 ? (
        <EmptyState icon="bookings" title="Nenhuma reserva encontrada" description="Este solicitante ainda não fez reservas." />
      ) : (
        <>
          <div className={styles.modalSummary}>
            <Tag tone="blue">
              {bookings.length} {bookings.length === 1 ? "reserva" : "reservas"}
            </Tag>
            {statusCounts.map(([status, count]) => (
              <Tag key={status} tone={STATUS_TONE[status]}>
                {STATUS_LABEL[status]}: {count}
              </Tag>
            ))}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Período</th>
                  <th>Espaço</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <span className="cell-main">{formatRange(b.start_datetime, b.end_datetime)}</span>
                      <span className="cell-sub">Solicitada em {formatDateTime(b.created_at)}</span>
                    </td>
                    <td>
                      <span className="cell-main">{b.space_name}</span>
                      {b.status === "REJECTED" && b.rejection_reason && (
                        <span className="cell-sub">Motivo da recusa: {b.rejection_reason}</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
}
