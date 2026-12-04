"use client";

import { useState, type FormEvent } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { Alert, ChipGroup, EmptyState, ErrorBlock, Field, LoadingBlock, Modal, Tag } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { DAY_NAMES, hhmm, SPACE_TYPE_LABEL } from "@/lib/format";
import type { Availability, CatalogEquipment, Equipment, Space, SpaceDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import styles from "./page.module.css";

type Tab = "equipamentos" | "disponibilidade";

type Props = {
  space: Space;
  /** Equipamentos criados nesta sessão da tela (os únicos com id conhecido). */
  createdEquipment: Equipment[];
  onEquipmentCreated: (equipment: Equipment) => void;
  onEquipmentDeleted: (equipmentId: number) => void;
  onClose: () => void;
};

/** Modal "Gerenciar": equipamentos e janelas de disponibilidade de um espaço ativo. */
export function ManageSpaceModal({
  space,
  createdEquipment,
  onEquipmentCreated,
  onEquipmentDeleted,
  onClose,
}: Props) {
  const [tab, setTab] = useState<Tab>("equipamentos");
  const { data, error, loading, reload } = useApi<SpaceDetail>(`/spaces/${space.id}`);
  // Por segurança, trata listas ausentes como vazias
  const equipment = data?.equipamentos ?? [];
  const windows = data?.availability ?? [];

  return (
    <Modal
      size="lg"
      title={`Gerenciar: ${space.name}`}
      subtitle={`${SPACE_TYPE_LABEL[space.type]} · capacidade para ${space.capacity} pessoa${space.capacity === 1 ? "" : "s"}`}
      onClose={onClose}
      footer={
        <button className="btn btn-secondary" type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <ChipGroup<Tab>
        label="Seções do espaço"
        value={tab}
        onChange={setTab}
        options={[
          { value: "equipamentos", label: "Equipamentos", count: data ? equipment.length : undefined },
          { value: "disponibilidade", label: "Disponibilidade", count: data ? windows.length : undefined },
        ]}
      />

      {!data && loading && <LoadingBlock label="Carregando dados do espaço..." />}
      {!data && error && <ErrorBlock message={error} onRetry={reload} />}
      {data && error && <Alert tone="error">Não foi possível atualizar os dados: {error}</Alert>}

      {data && tab === "equipamentos" && (
        <EquipmentTab
          spaceId={space.id}
          equipment={equipment}
          createdEquipment={createdEquipment}
          onCreated={onEquipmentCreated}
          onDeleted={onEquipmentDeleted}
          reload={reload}
        />
      )}
      {data && tab === "disponibilidade" && (
        <AvailabilityTab spaceId={space.id} windows={windows} reload={reload} />
      )}
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Aba Equipamentos
// -----------------------------------------------------------------------------

type EquipmentRow = { key: string; name: string; quantity: number; id: number | null };

function EquipmentTab({
  spaceId,
  equipment,
  createdEquipment,
  onCreated,
  onDeleted,
  reload,
}: {
  spaceId: number;
  equipment: CatalogEquipment[];
  createdEquipment: Equipment[];
  onCreated: (equipment: Equipment) => void;
  onDeleted: (equipmentId: number) => void;
  reload: () => void;
}) {
  const { toast } = usePanel();
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // GET /spaces/:id não envia o id do equipamento. Ligamos cada linha a um
  // equipamento criado nesta sessão pelo nome (o banco não deixa repetir o
  // nome no mesmo espaço) para poder excluir.
  const rows: EquipmentRow[] = equipment.map((item) => {
    const match = createdEquipment.find((created) => created.name === item.name);
    return { key: item.name, name: item.name, quantity: item.quantity, id: match?.id ?? null };
  });

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const qty = Number(quantity);
    if (!name.trim()) {
      setFormError("Informe o nome do equipamento.");
      return;
    }
    if (!Number.isInteger(qty) || qty < 1) {
      setFormError("A quantidade deve ser um número inteiro maior ou igual a 1.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const created = await api<Equipment>(`/spaces/${spaceId}/equipment`, {
        method: "POST",
        body: { name: name.trim(), quantity: qty, notes: notes.trim() || null },
      });
      onCreated(created);
      toast(`Equipamento "${created.name}" adicionado.`, "success");
      setName("");
      setQuantity("1");
      setNotes("");
      reload();
    } catch (e) {
      // 409 = já existe um equipamento com esse nome neste espaço
      setFormError(
        e instanceof ApiError && e.status === 409
          ? "Este espaço já tem um equipamento com esse nome."
          : errorMessage(e),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row: EquipmentRow) {
    if (row.id === null) return;
    setDeletingId(row.id);
    try {
      await api(`/spaces/${spaceId}/equipment/${row.id}`, { method: "DELETE" });
      onDeleted(row.id);
      toast(`Equipamento "${row.name}" removido.`, "success");
      reload();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className={styles.tabBody}>
      <Alert tone="info">
        A API ainda não envia o identificador dos equipamentos já cadastrados. Por isso só é possível excluir
        os equipamentos adicionados agora, nesta tela.
      </Alert>

      {rows.length === 0 ? (
        <EmptyState icon="tool" title="Nenhum equipamento cadastrado" description="Use o formulário abaixo para adicionar." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Equipamento</th>
                <th className="num">Quantidade</th>
                <th className="actions">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="cell-main">{row.name}</td>
                  <td className="num">{row.quantity}</td>
                  <td className="actions">
                    <button
                      className="btn btn-danger-ghost btn-sm"
                      type="button"
                      disabled={row.id === null || deletingId !== null}
                      title={
                        row.id === null
                          ? "Não é possível excluir: a API ainda não envia o id deste equipamento."
                          : "Excluir equipamento"
                      }
                      onClick={() => handleDelete(row)}
                    >
                      <Icon name="trash" />
                      {deletingId === row.id ? "Excluindo..." : "Excluir"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className={styles.sectionTitle}>Adicionar equipamento</h3>
      <form className={styles.addForm} onSubmit={handleAdd} noValidate>
        {formError && (
          <div className="field-full">
            <Alert tone="error">{formError}</Alert>
          </div>
        )}
        <Field label="Nome">
          <input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Quantidade">
          <input
            className="input"
            type="number"
            min={1}
            step={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>
        <Field label="Observações (opcional)">
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          <Icon name="plus" />
          {saving ? "Adicionando..." : "Adicionar"}
        </button>
      </form>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Aba Disponibilidade
// -----------------------------------------------------------------------------

const WEEKDAYS = [1, 2, 3, 4, 5]; // segunda a sexta
const OVERLAP_MESSAGE = "Essa janela se sobrepõe a outra já cadastrada nesse dia.";

type WindowBody = { day_of_week: number; start_time: string; end_time: string; is_external_allowed: boolean };

/** Cria uma janela; traduz o 409 (a API fala de "reserva", o que confunde). */
async function createWindow(spaceId: number, body: WindowBody) {
  try {
    return await api<Availability>(`/spaces/${spaceId}/availability`, { method: "POST", body });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) throw new ApiError(OVERLAP_MESSAGE, 409);
    throw e;
  }
}

function AvailabilityTab({
  spaceId,
  windows,
  reload,
}: {
  spaceId: number;
  windows: Availability[];
  reload: () => void;
}) {
  const { toast } = usePanel();
  const [day, setDay] = useState(1);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("18:00");
  const [external, setExternal] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  // Agrupa as janelas por dia da semana, ordenadas pelo horário de início
  const byDay = DAY_NAMES.map((_, dayIndex) =>
    windows
      .filter((w) => w.day_of_week === dayIndex)
      .sort((a, b) => a.start_time.localeCompare(b.start_time)),
  );

  function validate(): string | null {
    if (!start || !end) return "Informe o horário de início e de fim.";
    if (end <= start) return "O horário de fim deve ser depois do horário de início.";
    return null;
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setFormError(problem);
      return;
    }
    // Confere a sobreposição antes de chamar a API (ela também bloqueia)
    const clash = byDay[day].some((w) => start < hhmm(w.end_time) && hhmm(w.start_time) < end);
    if (clash) {
      setFormError(OVERLAP_MESSAGE);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await createWindow(spaceId, { day_of_week: day, start_time: start, end_time: end, is_external_allowed: external });
      toast(`Janela de ${DAY_NAMES[day]} (${start}–${end}) adicionada.`, "success");
      reload();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // Cria a mesma janela de segunda a sexta, uma por vez, e informa as falhas
  async function handleApplyWeekdays() {
    const problem = validate();
    if (problem) {
      setFormError(problem);
      return;
    }
    setBusy(true);
    setFormError(null);
    const failures: string[] = [];
    for (const weekday of WEEKDAYS) {
      try {
        await createWindow(spaceId, {
          day_of_week: weekday,
          start_time: start,
          end_time: end,
          is_external_allowed: external,
        });
      } catch (e) {
        failures.push(`${DAY_NAMES[weekday]}: ${errorMessage(e)}`);
      }
    }
    setBusy(false);
    reload();

    const created = WEEKDAYS.length - failures.length;
    if (failures.length === 0) {
      toast(`Janela ${start}–${end} criada de segunda a sexta.`, "success");
    } else {
      if (created > 0) toast(`${created} de ${WEEKDAYS.length} janelas criadas.`, "info");
      setFormError(`Não foi possível criar em ${failures.length} dia(s):\n${failures.join("\n")}`);
    }
  }

  async function handleRemove(slot: Availability) {
    setRemovingId(slot.id);
    try {
      await api(`/spaces/${spaceId}/availability/${slot.id}`, { method: "DELETE" });
      toast(`Janela de ${DAY_NAMES[slot.day_of_week]} removida.`, "success");
      setConfirmId(null);
      reload();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className={styles.tabBody}>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Janelas em que o espaço pode ser reservado. As marcadas como “Externo” ficam abertas para os
        solicitantes; as de “Só interno” servem apenas para uso da equipe.
      </p>

      <div className={styles.week}>
        {byDay.map((dayWindows, dayIndex) => (
          <div key={DAY_NAMES[dayIndex]} className={styles.day}>
            <span className={styles.dayName}>{DAY_NAMES[dayIndex]}</span>
            {dayWindows.length === 0 && <span className={styles.dayEmpty}>Fechado</span>}
            {dayWindows.map((w) => (
              <div key={w.id} className={styles.slot}>
                <span className={styles.slotTime}>
                  {hhmm(w.start_time)}–{hhmm(w.end_time)}
                </span>
                {w.is_external_allowed ? <Tag tone="green">Externo</Tag> : <Tag tone="blue">Só interno</Tag>}
                <div className={styles.slotActions}>
                  {confirmId === w.id ? (
                    <>
                      <button
                        className="btn btn-danger btn-sm"
                        type="button"
                        disabled={removingId !== null}
                        onClick={() => handleRemove(w)}
                      >
                        {removingId === w.id ? "Removendo..." : "Confirmar"}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        type="button"
                        disabled={removingId !== null}
                        onClick={() => setConfirmId(null)}
                      >
                        Não
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn btn-danger-ghost btn-sm"
                      type="button"
                      disabled={removingId !== null || busy}
                      title="Remover esta janela"
                      onClick={() => setConfirmId(w.id)}
                    >
                      <Icon name="trash" />
                      Remover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <h3 className={styles.sectionTitle}>Adicionar janela</h3>
      <form className={styles.availabilityForm} onSubmit={handleAdd} noValidate>
        {formError && (
          <div className="field-full">
            <Alert tone="error">
              <span style={{ whiteSpace: "pre-line" }}>{formError}</span>
            </Alert>
          </div>
        )}
        <Field label="Dia da semana">
          <select className="select" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAY_NAMES.map((dayName, index) => (
              <option key={dayName} value={index}>
                {dayName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Início">
          <input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Fim">
          <input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <label className="checkbox" style={{ alignSelf: "center" }}>
          <input type="checkbox" checked={external} onChange={(e) => setExternal(e.target.checked)} />
          Liberado para uso externo
        </label>
        <div className={styles.formActions}>
          <button
            className="btn btn-secondary"
            type="button"
            disabled={busy}
            title="Cria a mesma janela de segunda a sexta"
            onClick={handleApplyWeekdays}
          >
            <Icon name="calendar" />
            Aplicar a dias úteis
          </button>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            <Icon name="plus" />
            {busy ? "Salvando..." : "Adicionar janela"}
          </button>
        </div>
      </form>
    </div>
  );
}
