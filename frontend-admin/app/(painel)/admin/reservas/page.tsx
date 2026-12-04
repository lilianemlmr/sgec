"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Alert, ChipGroup, EmptyState, ErrorBlock, Field, LoadingBlock, SearchInput, StatusBadge } from "@/components/ui";
import { dateKey, durationHours, formatHours, formatRange, normalize } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { useNow } from "@/lib/useNow";
import type { Booking, BookingStatus, BookingWithNames } from "@/lib/types";
import { BookingDetailsModal } from "./BookingDetailsModal";
import { downloadBookingsCsv } from "./csv";
import styles from "./page.module.css";

type StatusFilter = "ALL" | BookingStatus;

const PAGE_SIZE = 20;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "PENDING", label: "Pendentes" },
  { value: "APPROVED", label: "Aprovadas" },
  { value: "REJECTED", label: "Recusadas" },
  { value: "CANCELLED", label: "Canceladas" },
];

export default function ReservasPage() {
  const bookings = useApi<BookingWithNames[]>("/bookings");
  const now = useNow();

  // Filtros
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [spaceId, setSpaceId] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // Ordenação, paginação e reserva aberta no modal
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const all = bookings.data;

  // Espaços que aparecem nas reservas (para o select)
  const spaces = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of all ?? []) map.set(b.space_id, b.space_name);
    return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [all]);

  const invalidPeriod = from !== "" && to !== "" && from > to;

  // Todos os filtros, exceto o de status (usado para as contagens dos chips)
  const baseFiltered = useMemo(() => {
    const term = normalize(search.trim());
    // "#12" procura exatamente a reserva 12; sem "#", procura no id, solicitante e espaço
    const idTerm = /^#\d+$/.test(term) ? Number(term.slice(1)) : null;
    return (all ?? []).filter((b) => {
      if (spaceId && String(b.space_id) !== spaceId) return false;
      const day = dateKey(b.start_datetime);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (idTerm !== null) {
        if (b.id !== idTerm) return false;
      } else if (term) {
        const text = normalize(`${b.id} ${b.user_name} ${b.space_name}`);
        if (!text.includes(term)) return false;
      }
      return true;
    });
  }, [all, spaceId, search, from, to]);

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = { ALL: baseFiltered.length, PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 };
    for (const b of baseFiltered) result[b.status] += 1;
    return result;
  }, [baseFiltered]);

  // Linhas finais: filtro de status + ordenação por início
  const rows = useMemo(() => {
    const list = status === "ALL" ? baseFiltered : baseFiltered.filter((b) => b.status === status);
    return [...list].sort((a, b) => {
      const diff = new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime();
      // empate no horário: desempata pelo número da reserva
      const result = diff !== 0 ? diff : a.id - b.id;
      return newestFirst ? -result : result;
    });
  }, [baseFiltered, status, newestFirst]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageRows = rows.slice(firstIndex, firstIndex + PAGE_SIZE);

  const selected = selectedId === null ? undefined : all?.find((b) => b.id === selectedId);
  const hasFilters = status !== "ALL" || spaceId !== "" || search !== "" || from !== "" || to !== "";

  // Toda mudança de filtro volta para a página 1
  function changeFilter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  function clearFilters() {
    setStatus("ALL");
    setSpaceId("");
    setSearch("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  /** Atualiza a linha na hora e busca a lista de novo no servidor. */
  function handleChanged(updated: Booking) {
    bookings.mutate((list) => list?.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
    bookings.reload();
  }

  if (!all) {
    if (bookings.error) return <ErrorBlock message={bookings.error} onRetry={bookings.reload} />;
    return <LoadingBlock label="Carregando reservas..." />;
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Histórico completo</h2>
          <p>Consulte, filtre e exporte todas as reservas feitas nos espaços.</p>
        </div>
        <div className="toolbar">
          <button className="btn btn-secondary" type="button" disabled={bookings.loading} onClick={bookings.reload}>
            <Icon name="refresh" />
            {bookings.loading ? "Atualizando..." : "Atualizar"}
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={rows.length === 0}
            onClick={() => downloadBookingsCsv(rows)}
          >
            <Icon name="download" />
            Exportar CSV
          </button>
        </div>
      </div>

      {bookings.error && <Alert tone="error">Não foi possível atualizar a lista: {bookings.error}</Alert>}

      <div className="toolbar">
        <ChipGroup
          label="Filtrar por status"
          value={status}
          onChange={changeFilter(setStatus)}
          options={STATUS_FILTERS.map((option) => ({ ...option, count: counts[option.value] }))}
        />
      </div>

      <div className={styles.filters}>
        <SearchInput value={search} onChange={changeFilter(setSearch)} placeholder="Buscar solicitante, espaço ou #id" />
        <div className={styles.spaceField}>
          <Field label="Espaço">
            <select className="select" value={spaceId} onChange={(e) => changeFilter(setSpaceId)(e.target.value)}>
              <option value="">Todos os espaços</option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="De">
          <input className="input" type="date" value={from} max={to || undefined} onChange={(e) => changeFilter(setFrom)(e.target.value)} />
        </Field>
        <Field label="Até">
          <input className="input" type="date" value={to} min={from || undefined} onChange={(e) => changeFilter(setTo)(e.target.value)} />
        </Field>
        <button className="btn btn-ghost" type="button" disabled={!hasFilters} onClick={clearFilters}>
          <Icon name="close" />
          Limpar filtros
        </button>
      </div>

      {invalidPeriod && <Alert tone="warn">A data inicial é depois da data final. Ajuste o período.</Alert>}

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="panel-kicker">Reservas</p>
            <h3>
              {rows.length} {rows.length === 1 ? "reserva encontrada" : "reservas encontradas"}
            </h3>
          </div>
        </div>

        {all.length === 0 ? (
          <EmptyState icon="bookings" title="Nenhuma reserva cadastrada" description="Quando alguém reservar um espaço, ela aparecerá aqui." />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="filter"
            title="Nenhuma reserva com esses filtros"
            description="Tente mudar o status, o espaço, a busca ou o período."
            action={
              <button className="btn btn-secondary btn-sm" type="button" onClick={clearFilters}>
                Limpar filtros
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Solicitante</th>
                    <th>Espaço</th>
                    <th aria-sort={newestFirst ? "descending" : "ascending"}>
                      <button
                        className={styles.sortButton}
                        type="button"
                        title="Inverter ordem"
                        onClick={() => setNewestFirst((value) => !value)}
                      >
                        Data / horário
                        <span className={styles.sortArrow} aria-hidden="true">
                          {newestFirst ? "↓" : "↑"}
                        </span>
                        <span className={styles.srOnly}>{newestFirst ? "(mais recentes primeiro)" : "(mais antigas primeiro)"}</span>
                      </button>
                    </th>
                    <th className="num">Duração</th>
                    <th>Status</th>
                    <th className="actions">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((b) => (
                    <tr key={b.id}>
                      <td className="muted">#{b.id}</td>
                      <td>
                        <span className="cell-main">{b.user_name}</span>
                      </td>
                      <td>{b.space_name}</td>
                      <td>{formatRange(b.start_datetime, b.end_datetime)}</td>
                      <td className="num">{formatHours(durationHours(b.start_datetime, b.end_datetime))}</td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="actions">
                        <button
                          className="btn btn-secondary btn-sm"
                          type="button"
                          aria-label={`Ver detalhes da reserva #${b.id}`}
                          onClick={() => setSelectedId(b.id)}
                        >
                          Detalhes
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>
                Mostrando {firstIndex + 1}–{firstIndex + pageRows.length} de {rows.length}
              </span>
              {totalPages > 1 && (
                <div className={styles.pageButtons}>
                  <button
                    className="btn btn-secondary btn-sm"
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label="Página anterior"
                  >
                    <Icon name="chevronLeft" />
                  </button>
                  <span>
                    Página {currentPage} de {totalPages}
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage(currentPage + 1)}
                    aria-label="Próxima página"
                  >
                    <Icon name="chevronRight" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {selected && (
        <BookingDetailsModal
          key={selected.id}
          booking={selected}
          now={now}
          onClose={() => setSelectedId(null)}
          onChanged={handleChanged}
        />
      )}
    </>
  );
}
