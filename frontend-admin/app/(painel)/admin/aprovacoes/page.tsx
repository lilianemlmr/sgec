"use client";

import { useMemo, useState } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { ChipGroup, EmptyState, ErrorBlock, LoadingBlock, SearchInput } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { SPACE_TYPES, SPACE_TYPE_LABEL, normalize } from "@/lib/format";
import type { Booking, PendingBooking, SpaceType } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useNow } from "@/lib/useNow";
import { HistoryModal } from "./HistoryModal";
import { PendingCard } from "./PendingCard";
import { RejectModal } from "./RejectModal";
import styles from "./page.module.css";

type TypeFilter = "ALL" | SpaceType;

/** Qual modal está aberto e para qual solicitação. */
type Dialog = { kind: "reject" | "history"; booking: PendingBooking } | null;

/**
 * 409 = a reserva já foi tratada (ex.: por outro gestor); 404 = ela não existe mais.
 * Nos dois casos a lista na tela está desatualizada e precisa ser recarregada.
 */
const isConflict = (e: unknown) => e instanceof ApiError && (e.status === 409 || e.status === 404);

/** Mais antigas primeiro (ordem de chegada); empate pelo número da reserva. */
function byOldest(a: PendingBooking, b: PendingBooking) {
  return a.created_at.localeCompare(b.created_at) || a.booking_id - b.booking_id;
}

export default function AprovacoesPage() {
  const { toast, refreshPending } = usePanel();
  const now = useNow();
  const { data, error, loading, reload, mutate } = useApi<PendingBooking[]>("/bookings/pending");

  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState<{ id: number; action: "approve" | "reject" } | null>(null);
  // Progresso da aprovação em lote (null = não está rodando).
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);

  // Lista ordenada (a API não garante a ordem).
  const queue = useMemo(() => [...(data ?? [])].sort(byOldest), [data]);

  // Filtro de texto (sem acentos/caixa) aplicado antes do filtro de tipo,
  // para que as contagens dos chips respeitem a busca.
  const searched = useMemo(() => {
    const term = normalize(search.trim());
    if (!term) return queue;
    return queue.filter((b) =>
      normalize(
        [b.user_name, b.user_email, b.company_name ?? "pessoa fisica", b.space_name].join(" "),
      ).includes(term),
    );
  }, [queue, search]);

  const visible = useMemo(
    () => (typeFilter === "ALL" ? searched : searched.filter((b) => b.space_type === typeFilter)),
    [searched, typeFilter],
  );

  const chipOptions = [
    { value: "ALL" as TypeFilter, label: "Todos", count: searched.length },
    ...SPACE_TYPES.map((type) => ({
      value: type as TypeFilter,
      label: SPACE_TYPE_LABEL[type],
      count: searched.filter((b) => b.space_type === type).length,
    })),
  ];

  // Só contam como selecionadas as que estão visíveis com os filtros atuais.
  const selectedVisible = visible.filter((b) => selected.has(b.booking_id));
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length;
  // Bloqueia as ações enquanto algo roda. Também durante uma atualização da lista:
  // assim a resposta antiga do GET não "devolve" à tela uma reserva recém-aprovada.
  const locked = bulk !== null || busy !== null || loading;

  /** Tira solicitações da lista local e da seleção. */
  function removeLocally(ids: number[]) {
    mutate((current) => current?.filter((b) => !ids.includes(b.booking_id)));
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  }

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      visible.forEach((b) => (allVisibleSelected ? next.delete(b.booking_id) : next.add(b.booking_id)));
      return next;
    });
  }

  async function approve(booking: PendingBooking) {
    setBusy({ id: booking.booking_id, action: "approve" });
    try {
      await api<Booking>(`/bookings/${booking.booking_id}/approve`, { method: "PATCH" });
      removeLocally([booking.booking_id]);
      toast(`Reserva de ${booking.user_name} em ${booking.space_name} aprovada.`, "success");
      refreshPending();
    } catch (e) {
      toast(errorMessage(e), "error");
      if (isConflict(e)) {
        reload();
        refreshPending();
      }
    } finally {
      setBusy(null);
    }
  }

  /** Chamado pelo modal de recusa; erros que não são 409 voltam para o modal mostrar. */
  async function reject(booking: PendingBooking, reason: string) {
    setBusy({ id: booking.booking_id, action: "reject" });
    try {
      await api<Booking>(`/bookings/${booking.booking_id}/reject`, {
        method: "PATCH",
        body: { reason },
      });
      removeLocally([booking.booking_id]);
      setDialog(null);
      toast(`Solicitação de ${booking.user_name} recusada.`, "success");
      refreshPending();
    } catch (e) {
      if (!isConflict(e)) throw e;
      setDialog(null);
      toast(errorMessage(e), "error");
      reload();
      refreshPending();
    } finally {
      setBusy(null);
    }
  }

  /** Aprova as selecionadas uma de cada vez (em sequência) e resume o resultado. */
  async function approveSelected() {
    const targets = selectedVisible;
    if (targets.length === 0) return;
    setBulk({ done: 0, total: targets.length });
    const approved: number[] = [];
    const failures: string[] = [];
    let conflict = false;
    for (const booking of targets) {
      try {
        await api<Booking>(`/bookings/${booking.booking_id}/approve`, { method: "PATCH" });
        approved.push(booking.booking_id);
      } catch (e) {
        if (isConflict(e)) conflict = true;
        failures.push(`nº ${booking.booking_id} (${booking.user_name}): ${errorMessage(e)}`);
      }
      setBulk({ done: approved.length + failures.length, total: targets.length });
    }
    removeLocally(approved);
    setBulk(null);
    refreshPending();
    if (conflict) reload();

    if (failures.length === 0) {
      toast(
        approved.length === 1 ? "1 solicitação aprovada." : `${approved.length} solicitações aprovadas.`,
        "success",
      );
    } else {
      const head =
        approved.length > 0
          ? `${approved.length} aprovada(s) e ${failures.length} com falha.`
          : `Nenhuma solicitação aprovada (${failures.length} com falha).`;
      toast(`${head} ${failures.join(" · ")}`, "error");
    }
  }

  // ---------------------------------------------------------------- render

  let content;
  if (loading && !data) {
    content = <LoadingBlock label="Carregando solicitações..." />;
  } else if (error && !data) {
    content = <ErrorBlock message={error} onRetry={reload} />;
  } else if (queue.length === 0) {
    content = (
      <EmptyState
        icon="checkCircle"
        title="Nenhuma solicitação pendente"
        description="Tudo em dia! Novas solicitações de reserva aparecem aqui."
      />
    );
  } else if (visible.length === 0) {
    content = (
      <EmptyState
        icon="filter"
        title="Nenhuma solicitação encontrada"
        description="Nenhuma solicitação pendente corresponde aos filtros escolhidos."
        action={
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setSearch("");
              setTypeFilter("ALL");
            }}
          >
            Limpar filtros
          </button>
        }
      />
    );
  } else {
    content = (
      <div className={styles.list}>
        {visible.map((booking) => (
          <PendingCard
            key={booking.booking_id}
            booking={booking}
            now={now}
            selected={selected.has(booking.booking_id)}
            busy={busy?.id === booking.booking_id ? busy.action : null}
            locked={locked}
            onToggle={() => toggle(booking.booking_id)}
            onApprove={() => approve(booking)}
            onReject={() => setDialog({ kind: "reject", booking })}
            onHistory={() => setDialog({ kind: "history", booking })}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Fila de solicitações</h2>
          <p>
            Analise os pedidos de reserva por ordem de chegada (mais antigos primeiro). Toda recusa
            precisa de justificativa.
          </p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={reload} disabled={locked}>
          <Icon name="refresh" />
          {loading && data ? "Atualizando..." : "Atualizar"}
        </button>
      </div>

      {error && data && <ErrorBlock message={`Não foi possível atualizar: ${error}`} onRetry={reload} />}

      {queue.length > 0 && (
        <div className="toolbar">
          <ChipGroup
            label="Filtrar por tipo de espaço"
            value={typeFilter}
            options={chipOptions}
            onChange={setTypeFilter}
          />
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buscar solicitante, e-mail, empresa ou espaço"
          />
          <div className="toolbar-spacer" />
          <div className={styles.bulkBar}>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={toggleAllVisible}
                disabled={visible.length === 0 || locked}
              />
              Selecionar todas
            </label>
            <button
              className="btn btn-success"
              type="button"
              onClick={approveSelected}
              disabled={selectedVisible.length === 0 || locked}
            >
              <Icon name="check" />
              {bulk
                ? `Aprovando ${Math.min(bulk.done + 1, bulk.total)} de ${bulk.total}...`
                : `Aprovar selecionadas${selectedVisible.length > 0 ? ` (${selectedVisible.length})` : ""}`}
            </button>
          </div>
        </div>
      )}

      {queue.length > 0 && (
        <p className={styles.summary}>
          {visible.length === queue.length
            ? `${queue.length} solicitação(ões) aguardando análise.`
            : `Mostrando ${visible.length} de ${queue.length} solicitação(ões) pendentes.`}
        </p>
      )}

      {content}

      {dialog?.kind === "reject" && (
        <RejectModal
          booking={dialog.booking}
          onConfirm={(reason) => reject(dialog.booking, reason)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "history" && (
        <HistoryModal booking={dialog.booking} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
