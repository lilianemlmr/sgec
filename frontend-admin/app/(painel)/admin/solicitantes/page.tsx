"use client";

import { useCallback, useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Alert, ChipGroup, EmptyState, ErrorBlock, LoadingBlock, SearchInput, Tag } from "@/components/ui";
import {
  formatDate,
  formatDocument,
  formatHours,
  formatPercent,
  initials,
  normalize,
  ROLE_LABEL,
  toNumber,
} from "@/lib/format";
import type { CompanyRow, ReportResponse, RequesterRow, UserListRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { CompanyModal } from "./CompanyModal";
import { RequesterBookingsModal } from "./RequesterBookingsModal";
import styles from "./page.module.css";

// O perfil dos solicitantes (vw_perfil_solicitantes) não depende do período,
// mas a rota exige start/end; usamos um intervalo bem amplo.
const REPORT_PATH = "/reports?start=2000-01-01&end=2100-01-01";

type View = "pessoas" | "empresas" | "equipe";
type TypeFilter = "todos" | "EMPRESA" | "PESSOA_FISICA";
type SortKey = "total" | "aprovadas" | "recusadas" | "canceladas" | "pendentes" | "horas" | "taxa";
type Sort = { key: SortKey; dir: "asc" | "desc" };

/** Linha do solicitante já com os números convertidos. */
type Person = {
  raw: RequesterRow;
  name: string;
  company: string | null;
  isCompany: boolean;
  total: number;
  aprovadas: number;
  recusadas: number;
  canceladas: number;
  pendentes: number;
  horas: number;
  /** aprovadas / (aprovadas + recusadas); null se não houve decisão. */
  taxa: number | null;
};

type CompanyGroup = {
  id: number;
  name: string;
  /** Dados cadastrais (vêm de GET /companies). */
  info?: CompanyRow;
  users: number;
  total: number;
  aprovadas: number;
  horas: number;
};

function toPerson(row: RequesterRow): Person {
  const aprovadas = toNumber(row.aprovadas);
  const recusadas = toNumber(row.recusadas);
  const decididas = aprovadas + recusadas;
  return {
    raw: row,
    name: row.user_name,
    company: row.company_name,
    isCompany: row.tipo === "EMPRESA",
    total: toNumber(row.total_reservas),
    aprovadas,
    recusadas,
    canceladas: toNumber(row.canceladas),
    pendentes: toNumber(row.pendentes),
    horas: toNumber(row.horas_aprovadas),
    taxa: decididas > 0 ? aprovadas / decididas : null,
  };
}

/** Agrupa os solicitantes pela empresa (company_id). */
function groupByCompany(people: Person[]): CompanyGroup[] {
  const groups = new Map<number, CompanyGroup>();
  for (const p of people) {
    const id = p.raw.company_id;
    if (id === null) continue;
    const current = groups.get(id) ?? {
      id,
      name: p.company ?? `Empresa #${id}`,
      users: 0,
      total: 0,
      aprovadas: 0,
      horas: 0,
    };
    groups.set(id, {
      ...current,
      users: current.users + 1,
      total: current.total + p.total,
      aprovadas: current.aprovadas + p.aprovadas,
      horas: current.horas + p.horas,
    });
  }
  return [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"));
}

const SORT_COLUMNS: { key: SortKey; label: string }[] = [
  { key: "total", label: "Total" },
  { key: "aprovadas", label: "Aprovadas" },
  { key: "recusadas", label: "Recusadas" },
  { key: "canceladas", label: "Canceladas" },
  { key: "pendentes", label: "Pendentes" },
  { key: "horas", label: "Horas aprovadas" },
  { key: "taxa", label: "Taxa de aprovação" },
];

function Metric({ icon, tone, label, value }: { icon: IconName; tone: string; label: string; value: string | number }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}>
        <Icon name={icon} />
      </div>
      <div className="metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

export default function SolicitantesPage() {
  const { data, error, loading, reload: reloadReport } = useApi<ReportResponse>(REPORT_PATH);
  // Dados cadastrais (rotas GET /users e GET /companies, só ADMIN).
  const usersApi = useApi<UserListRow[]>("/users");
  const companiesApi = useApi<CompanyRow[]>("/companies");
  const reloadUsers = usersApi.reload;
  const reloadCompanies = companiesApi.reload;
  const reload = useCallback(() => {
    reloadReport();
    reloadUsers();
    reloadCompanies();
  }, [reloadReport, reloadUsers, reloadCompanies]);

  const [view, setView] = useState<View>("pessoas");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("todos");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "total", dir: "desc" });
  const [selected, setSelected] = useState<RequesterRow | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<number | null>(null);

  const closeModal = useCallback(() => setSelected(null), []);
  const closeCompanyModal = useCallback(() => setSelectedCompany(null), []);

  const people = useMemo(() => (data?.requesters ?? []).map(toPerson), [data]);
  const usersById = useMemo(() => new Map((usersApi.data ?? []).map((u) => [u.id, u])), [usersApi.data]);
  const staff = useMemo(() => (usersApi.data ?? []).filter((u) => u.role !== "CLIENT"), [usersApi.data]);

  // Empresas: cadastro completo de GET /companies + horas aprovadas do relatório.
  // Se a rota não existir (API antiga), agrupa a partir dos solicitantes.
  const companies = useMemo(() => {
    const grouped = groupByCompany(people);
    if (!companiesApi.data) return grouped;
    const hoursById = new Map(grouped.map((g) => [g.id, g.horas]));
    return companiesApi.data.map(
      (c): CompanyGroup => ({
        id: c.id,
        name: c.trade_name || c.corporate_name,
        info: c,
        users: c.total_usuarios,
        total: c.total_reservas,
        aprovadas: c.aprovadas,
        horas: hoursById.get(c.id) ?? 0,
      }),
    );
  }, [people, companiesApi.data]);

  // Números do topo.
  const totals = useMemo(
    () => ({
      empresas: companies.length,
      pessoasFisicas: people.filter((p) => !p.isCompany).length,
      reservas: people.reduce((sum, p) => sum + p.total, 0),
      horas: people.reduce((sum, p) => sum + p.horas, 0),
    }),
    [people, companies],
  );

  // Lista filtrada (tipo + busca) e ordenada.
  const visiblePeople = useMemo(() => {
    const term = normalize(search.trim());
    const filtered = people.filter((p) => {
      if (typeFilter === "EMPRESA" && !p.isCompany) return false;
      if (typeFilter === "PESSOA_FISICA" && p.isCompany) return false;
      if (!term) return true;
      return normalize(`${p.name} ${p.company ?? ""}`).includes(term);
    });
    const factor = sort.dir === "asc" ? 1 : -1;
    // Taxa "—" (null) fica sempre no fim.
    const value = (p: Person) => p[sort.key] ?? (sort.dir === "asc" ? Infinity : -Infinity);
    return [...filtered].sort(
      (a, b) => (value(a) - value(b)) * factor || a.name.localeCompare(b.name, "pt-BR"),
    );
  }, [people, typeFilter, search, sort]);

  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" },
    );
  }

  if (loading && !data) return <LoadingBlock label="Carregando solicitantes..." />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const extraError = (!usersApi.data && usersApi.error) || (!companiesApi.data && companiesApi.error);

  const companyCount = people.filter((p) => p.isCompany).length;

  return (
    <>
      {extraError && (
        <Alert tone="warn">
          Não foi possível carregar os dados cadastrais de usuários e empresas ({extraError}). Mostrando apenas o
          resumo de reservas.
        </Alert>
      )}

      {error && (
        <Alert tone="error">
          Não foi possível atualizar os dados: {error}
        </Alert>
      )}

      <section className={`metrics-grid ${styles.metrics}`}>
        <Metric icon="building" tone="blue" label="Empresas" value={totals.empresas} />
        <Metric icon="users" tone="orange" label="Pessoas físicas" value={totals.pessoasFisicas} />
        <Metric icon="bookings" tone="blue" label="Total de reservas" value={totals.reservas} />
        <Metric icon="clock" tone="green" label="Horas aprovadas" value={formatHours(totals.horas)} />
      </section>

      <div className="toolbar">
        <ChipGroup<View>
          label="Visão"
          value={view}
          onChange={setView}
          options={[
            { value: "pessoas", label: "Por solicitante", count: people.length },
            { value: "empresas", label: "Por empresa", count: companies.length },
            ...(usersApi.data ? [{ value: "equipe" as View, label: "Equipe", count: staff.length }] : []),
          ]}
        />
        <div className="toolbar-spacer" />
        <button className="btn btn-secondary btn-sm" type="button" onClick={reload} disabled={loading}>
          <Icon name="refresh" />
          {loading ? "Atualizando..." : "Atualizar"}
        </button>
      </div>

      {view === "pessoas" ? (
        <>
          <div className="toolbar">
            <ChipGroup<TypeFilter>
              label="Tipo de solicitante"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: "todos", label: "Todos", count: people.length },
                { value: "EMPRESA", label: "Empresas", count: companyCount },
                { value: "PESSOA_FISICA", label: "Pessoa física", count: people.length - companyCount },
              ]}
            />
            <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nome ou empresa" />
          </div>

          <section className="panel">
            {visiblePeople.length === 0 ? (
              <EmptyState
                icon="users"
                title={people.length === 0 ? "Nenhum solicitante cadastrado" : "Nenhum solicitante encontrado"}
                description={
                  people.length === 0
                    ? "Quando clientes se cadastrarem, eles aparecerão aqui."
                    : "Tente outro termo de busca ou outro filtro."
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Solicitante</th>
                      <th>Empresa</th>
                      <th>Tipo</th>
                      {SORT_COLUMNS.map((col) => {
                        const active = sort.key === col.key;
                        return (
                          <th
                            key={col.key}
                            className="num"
                            aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                          >
                            <button
                              type="button"
                              className={`${styles.sortButton} ${active ? styles.sortActive : ""}`}
                              onClick={() => toggleSort(col.key)}
                              title="Ordenar por esta coluna"
                            >
                              {col.label}
                              <span className={styles.sortArrow} aria-hidden="true">
                                {active ? (sort.dir === "asc" ? "▲" : "▼") : ""}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePeople.map((p) => (
                      <tr key={p.raw.user_id}>
                        <td>
                          <button
                            type="button"
                            className={styles.personButton}
                            onClick={() => setSelected(p.raw)}
                            title="Ver reservas deste solicitante"
                            aria-label={`Ver reservas de ${p.name}`}
                          >
                            <span className="small-avatar">{initials(p.name)}</span>
                            <span>
                              <strong>{p.name}</strong>
                              <span className="cell-sub">
                                {usersById.get(p.raw.user_id)?.email ?? "Ver reservas"}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td>
                          {p.isCompany ? (p.company ?? "—") : <span className="muted">Pessoa física</span>}
                          {usersById.get(p.raw.user_id)?.cpf_cnpj && (
                            <span className="cell-sub">{formatDocument(usersById.get(p.raw.user_id)?.cpf_cnpj)}</span>
                          )}
                        </td>
                        <td>
                          {p.isCompany ? <Tag tone="blue">Empresa</Tag> : <Tag tone="gray">Pessoa física</Tag>}
                        </td>
                        <td className="num">{p.total}</td>
                        <td className="num">{p.aprovadas}</td>
                        <td className="num">{p.recusadas}</td>
                        <td className="num">{p.canceladas}</td>
                        <td className="num">{p.pendentes}</td>
                        <td className="num">{formatHours(p.horas)}</td>
                        <td className="num">{p.taxa === null ? "—" : formatPercent(p.taxa)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : view === "empresas" ? (
        <section className="panel">
          {companies.length === 0 ? (
            <EmptyState
              icon="building"
              title="Nenhuma empresa com usuários cadastrados"
              description="Empresas aparecem aqui quando algum funcionário delas se cadastra."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Empresa</th>
                    {companiesApi.data && <th>CNPJ</th>}
                    {companiesApi.data && <th>Responsável legal</th>}
                    <th className="num">Usuários</th>
                    <th className="num">Total de reservas</th>
                    <th className="num">Aprovadas</th>
                    <th className="num">Horas aprovadas</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map((c) => (
                    <tr key={c.id}>
                      <td>
                        {c.info ? (
                          <button
                            type="button"
                            className={styles.personButton}
                            onClick={() => setSelectedCompany(c.id)}
                            aria-label={`Ver dados da empresa ${c.name}`}
                          >
                            <span>
                              <strong>{c.name}</strong>
                              <span className="cell-sub">{c.info.corporate_name}</span>
                            </span>
                          </button>
                        ) : (
                          <span className="cell-main">{c.name}</span>
                        )}
                      </td>
                      {c.info && <td>{formatDocument(c.info.cnpj)}</td>}
                      {c.info && (
                        <td>
                          {c.info.legal_rep_name}
                          {c.info.phone && <span className="cell-sub">{c.info.phone}</span>}
                        </td>
                      )}
                      <td className="num">{c.users}</td>
                      <td className="num">{c.total}</td>
                      <td className="num">{c.aprovadas}</td>
                      <td className="num">{formatHours(c.horas)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="panel">
          {staff.length === 0 ? (
            <EmptyState icon="users" title="Nenhum usuário da equipe" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>Perfil</th>
                    <th>Desde</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <span className={styles.personButton}>
                          <span className="small-avatar">{initials(u.name)}</span>
                          <strong>{u.name}</strong>
                        </span>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <Tag tone={u.role === "ADMIN" ? "blue" : "gray"}>{ROLE_LABEL[u.role]}</Tag>
                      </td>
                      <td>{formatDate(u.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selected && <RequesterBookingsModal requester={selected} onClose={closeModal} />}
      {selectedCompany !== null && <CompanyModal companyId={selectedCompany} onClose={closeCompanyModal} />}
    </>
  );
}
