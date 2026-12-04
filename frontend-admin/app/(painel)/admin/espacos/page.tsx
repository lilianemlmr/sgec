"use client";

import { useMemo, useState } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { ChipGroup, EmptyState, ErrorBlock, LoadingBlock, Modal, SearchInput, Tag } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { normalize, SPACE_TYPE_LABEL, SPACE_TYPES } from "@/lib/format";
import type { Equipment, Space, SpaceType } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ManageSpaceModal } from "./ManageSpaceModal";
import { SpaceFormModal } from "./SpaceFormModal";
import styles from "./page.module.css";

type StatusFilter = "active" | "inactive" | "all";
type TypeFilter = SpaceType | "ALL";

/** Qual janela modal está aberta no momento. */
type Dialog =
  | { kind: "create" }
  | { kind: "edit"; space: Space }
  | { kind: "deactivate"; space: Space }
  | { kind: "manage"; space: Space }
  | null;

export default function EspacosPage() {
  const { toast } = usePanel();
  const { data, error, loading, reload, mutate } = useApi<Space[]>("/spaces?all=true");

  const [status, setStatus] = useState<StatusFilter>("active");
  const [type, setType] = useState<TypeFilter>("ALL");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  // Equipamentos criados nesta sessão, por espaço (únicos com id conhecido)
  const [createdEquipment, setCreatedEquipment] = useState<Record<number, Equipment[]>>({});

  const spaces = useMemo(() => data ?? [], [data]);
  const activeCount = spaces.filter((s) => s.is_active).length;

  // Aplica os filtros de status, tipo e busca
  const filtered = useMemo(() => {
    const term = normalize(search.trim());
    return spaces
      .filter((s) => (status === "all" ? true : status === "active" ? s.is_active : !s.is_active))
      .filter((s) => type === "ALL" || s.type === type)
      .filter(
        (s) =>
          !term ||
          normalize(s.name).includes(term) ||
          normalize(s.description ?? "").includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [spaces, status, type, search]);

  /** Substitui (ou acrescenta) um espaço na lista local. */
  function upsert(space: Space) {
    mutate((current) => {
      const list = current ?? [];
      return list.some((s) => s.id === space.id)
        ? list.map((s) => (s.id === space.id ? space : s))
        : [...list, space];
    });
  }

  async function deactivate(space: Space) {
    setBusyId(space.id);
    try {
      await api(`/spaces/${space.id}`, { method: "DELETE" });
      upsert({ ...space, is_active: false });
      toast(`"${space.name}" foi desativado.`, "success");
      setDialog(null);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function reactivate(space: Space) {
    setBusyId(space.id);
    try {
      const saved = await api<Space>(`/spaces/${space.id}`, { method: "PUT", body: { is_active: true } });
      upsert(saved);
      toast(`"${space.name}" voltou ao catálogo.`, "success");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  function handleSaved(saved: Space) {
    const isNew = dialog?.kind === "create";
    upsert(saved);
    setDialog(null);
    toast(isNew ? `Espaço "${saved.name}" cadastrado.` : `Alterações em "${saved.name}" salvas.`, "success");
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Espaços cadastrados</h2>
          <p>Cadastre salas, laboratórios e áreas de coworking, seus equipamentos e horários de funcionamento.</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={() => setDialog({ kind: "create" })}>
          <Icon name="plus" />
          Novo espaço
        </button>
      </div>

      <div className="toolbar">
        <ChipGroup<StatusFilter>
          label="Situação"
          value={status}
          onChange={setStatus}
          options={[
            { value: "active", label: "Ativos", count: data ? activeCount : undefined },
            { value: "inactive", label: "Inativos", count: data ? spaces.length - activeCount : undefined },
            { value: "all", label: "Todos", count: data ? spaces.length : undefined },
          ]}
        />
        <select
          className="select"
          aria-label="Tipo de espaço"
          value={type}
          style={{ width: "auto" }}
          onChange={(e) => setType(e.target.value as TypeFilter)}
        >
          <option value="ALL">Todos os tipos</option>
          {SPACE_TYPES.map((t) => (
            <option key={t} value={t}>
              {SPACE_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <div className="toolbar-spacer" />
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nome ou descrição" />
      </div>

      {!data && loading && <LoadingBlock label="Carregando espaços..." />}
      {error && <ErrorBlock message={error} onRetry={reload} />}

      {data && filtered.length === 0 && (
        <EmptyState
          icon="building"
          title={spaces.length === 0 ? "Nenhum espaço cadastrado" : "Nenhum espaço encontrado"}
          description={
            spaces.length === 0
              ? "Cadastre o primeiro espaço para que ele apareça no catálogo."
              : "Ajuste os filtros ou a busca para ver outros espaços."
          }
        />
      )}

      {data && filtered.length > 0 && (
        <div className="card-grid">
          {filtered.map((space) => (
            <article key={space.id} className={`card ${space.is_active ? "" : styles.inactiveCard}`}>
              <div className="card-header">
                <div className={styles.cardTitle}>
                  <h3>{space.name}</h3>
                  <div className="meta-list">
                    <span>
                      <Icon name="building" />
                      {SPACE_TYPE_LABEL[space.type]}
                    </span>
                    <span>
                      <Icon name="users" />
                      {space.capacity} pessoa{space.capacity === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
                {space.is_active ? <Tag tone="green">Ativo</Tag> : <Tag tone="gray">Inativo</Tag>}
              </div>

              <p className={styles.description}>{space.description || "Sem descrição."}</p>
              {!space.is_active && (
                <p className={styles.inactiveHint}>Reative o espaço para gerenciar equipamentos e horários.</p>
              )}

              <div className="card-footer">
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  disabled={!space.is_active}
                  title={
                    space.is_active
                      ? "Equipamentos e horários de funcionamento"
                      : "Reative o espaço para gerenciar equipamentos e horários"
                  }
                  onClick={() => setDialog({ kind: "manage", space })}
                >
                  <Icon name="tool" />
                  Gerenciar
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => setDialog({ kind: "edit", space })}
                >
                  <Icon name="edit" />
                  Editar
                </button>
                {space.is_active ? (
                  <button
                    className="btn btn-danger-ghost btn-sm"
                    type="button"
                    disabled={busyId === space.id}
                    onClick={() => setDialog({ kind: "deactivate", space })}
                  >
                    <Icon name="power" />
                    Desativar
                  </button>
                ) : (
                  <button
                    className="btn btn-success btn-sm"
                    type="button"
                    disabled={busyId === space.id}
                    onClick={() => reactivate(space)}
                  >
                    <Icon name="power" />
                    {busyId === space.id ? "Reativando..." : "Reativar"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modais */}
      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <SpaceFormModal
          key={dialog.kind === "edit" ? dialog.space.id : "novo"}
          space={dialog.kind === "edit" ? dialog.space : undefined}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {dialog?.kind === "deactivate" && (
        <Modal
          size="sm"
          title="Desativar espaço?"
          subtitle={dialog.space.name}
          onClose={() => busyId === null && setDialog(null)}
          footer={
            <>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={busyId !== null}
                onClick={() => setDialog(null)}
              >
                Cancelar
              </button>
              <button
                className="btn btn-danger"
                type="button"
                disabled={busyId !== null}
                onClick={() => deactivate(dialog.space)}
              >
                {busyId !== null ? "Desativando..." : "Desativar"}
              </button>
            </>
          }
        >
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            O espaço deixará de aparecer no catálogo dos solicitantes e não receberá novos pedidos. As reservas
            já existentes continuam valendo. Você pode reativá-lo depois.
          </p>
        </Modal>
      )}

      {dialog?.kind === "manage" && (
        <ManageSpaceModal
          space={dialog.space}
          createdEquipment={createdEquipment[dialog.space.id] ?? []}
          onEquipmentCreated={(equipment) =>
            setCreatedEquipment((prev) => ({
              ...prev,
              [equipment.space_id]: [...(prev[equipment.space_id] ?? []), equipment],
            }))
          }
          onEquipmentDeleted={(equipmentId) =>
            setCreatedEquipment((prev) => ({
              ...prev,
              [dialog.space.id]: (prev[dialog.space.id] ?? []).filter((e) => e.id !== equipmentId),
            }))
          }
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
