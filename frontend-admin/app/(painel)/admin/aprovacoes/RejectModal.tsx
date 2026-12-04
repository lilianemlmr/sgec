"use client";

import { useState, type FormEvent } from "react";
import { Alert, Field, Modal } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { errorMessage } from "@/lib/api";
import { formatRange } from "@/lib/format";
import type { PendingBooking } from "@/lib/types";
import styles from "./page.module.css";

// Justificativas comuns: um clique preenche o texto (o gestor pode editar depois).
const MAX_LENGTH = 500;

const SUGGESTIONS = [
  "Espaço indisponível na data solicitada",
  "Solicitação fora das regras de uso do espaço",
  "Informações insuficientes na solicitação",
];

type Props = {
  booking: PendingBooking;
  /** Envia a recusa. Deve lançar erro se a API falhar (o modal mostra a mensagem). */
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
};

/** Modal que pede a justificativa (obrigatória) antes de recusar. */
export function RejectModal({ booking, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const trimmed = reason.trim();
  const showRequired = touched && trimmed === "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!trimmed) return;
    setSending(true);
    setError(null);
    try {
      await onConfirm(trimmed);
      // Em caso de sucesso o componente pai fecha o modal.
    } catch (e) {
      setError(errorMessage(e));
      setSending(false);
    }
  }

  // Enquanto envia, não deixa fechar o modal.
  const close = sending ? () => {} : onClose;

  return (
    <Modal
      title="Recusar solicitação"
      subtitle={`${booking.space_name} · ${formatRange(booking.start_datetime, booking.end_datetime)}`}
      onClose={close}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={sending}>
            Voltar
          </button>
          <button className="btn btn-danger" type="submit" form="reject-form" disabled={sending}>
            <Icon name="xCircle" />
            {sending ? "Recusando..." : "Recusar solicitação"}
          </button>
        </>
      }
    >
      <form id="reject-form" className={styles.modalStack} onSubmit={handleSubmit}>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          A justificativa será enviada para <strong>{booking.user_name}</strong> e fica registrada no
          histórico da reserva.
        </p>

        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Justificativa da recusa (obrigatória)" hint={`${reason.length}/${MAX_LENGTH} caracteres`}>
          <textarea
            className="textarea"
            value={reason}
            rows={4}
            maxLength={MAX_LENGTH}
            placeholder="Explique ao solicitante por que o pedido foi recusado"
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={showRequired}
            aria-describedby={showRequired ? "reject-reason-error" : undefined}
            disabled={sending}
            autoFocus
          />
        </Field>
        {showRequired && (
          <p id="reject-reason-error" className={styles.fieldError} role="alert">
            Informe o motivo da recusa antes de continuar.
          </p>
        )}

        <div>
          <p className={styles.suggestionLabel}>Sugestões rápidas</p>
          <div className={styles.suggestions}>
            {SUGGESTIONS.map((text) => (
              <button
                key={text}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setReason(text)}
                disabled={sending}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
