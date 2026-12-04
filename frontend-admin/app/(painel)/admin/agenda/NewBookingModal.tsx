"use client";

import { useState, type FormEvent } from "react";
import { Alert, Field, Modal } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { toApiDateTime } from "@/lib/format";
import type { Booking, CatalogSpace } from "@/lib/types";

type Props = {
  spaces: CatalogSpace[];
  defaultSpaceId: number;
  defaultDate: string;
  /** Data mínima aceita (hoje): a API recusa reservas no passado. */
  minDate: string;
  onClose: () => void;
  /** Chamado com a reserva criada pela API. */
  onCreated: (booking: Booking) => void;
};

/** Formulário de reserva interna feita pelo gestor. */
export function NewBookingModal({ spaces, defaultSpaceId, defaultDate, minDate, onClose, onCreated }: Props) {
  const [spaceId, setSpaceId] = useState(defaultSpaceId);
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!date || !startTime || !endTime) {
      setError("Preencha a data e os horários.");
      return;
    }
    if (date < minDate) {
      setError("Escolha hoje ou uma data futura.");
      return;
    }
    // "HH:MM" pode ser comparado como texto.
    if (endTime <= startTime) {
      setError("O horário de término precisa ser depois do início.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const booking = await api<Booking>("/bookings", {
        method: "POST",
        body: {
          space_id: spaceId,
          start_datetime: toApiDateTime(date, startTime),
          end_datetime: toApiDateTime(date, endTime),
          notes: notes.trim() || null,
        },
      });
      onCreated(booking);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  const close = saving ? () => {} : onClose;

  return (
    <Modal
      title="Nova reserva"
      subtitle="Reserva de uso interno. Pode ser feita também em horários só internos."
      onClose={close}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className="btn btn-primary" type="submit" form="new-booking-form" disabled={saving}>
            {saving ? "Salvando..." : "Criar reserva"}
          </button>
        </>
      }
    >
      <form id="new-booking-form" className="form-grid" onSubmit={handleSubmit}>
        <Field label="Espaço" full>
          <select className="select" value={spaceId} onChange={(e) => setSpaceId(Number(e.target.value))}>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Data" full>
          <input className="input" type="date" required min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Início">
          <input
            className="input"
            type="time"
            step={1800}
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </Field>
        <Field label="Término">
          <input
            className="input"
            type="time"
            step={1800}
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
          />
        </Field>
        <Field label="Observações" full hint="Opcional. Ex.: manutenção, treinamento, evento interno.">
          <textarea className="textarea" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </form>
      {error && <Alert tone="error">{error}</Alert>}
    </Modal>
  );
}
