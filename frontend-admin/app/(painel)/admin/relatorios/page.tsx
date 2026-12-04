"use client";

import { useState, type ReactNode } from "react";
import { usePanel } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { Alert, ChipGroup, EmptyState, ErrorBlock, Field, LoadingBlock, Tag } from "@/components/ui";
import {
  addDays,
  DAY_NAMES,
  dateKey,
  formatHours,
  formatMonth,
  formatPercent,
  toNumber,
} from "@/lib/format";
import type { OccupancyRow, PeakHourRow, ReportResponse, RequesterRow, UsageRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useNow } from "@/lib/useNow";
import {
  csvNumber,
  downloadCsv,
  formatKey,
  monthStart,
  periodError,
  presetPeriod,
  PRESETS,
  type Period,
  type PresetId,
} from "./helpers";
import styles from "./page.module.css";

// -----------------------------------------------------------------------------
// Preparação dos dados (funções puras, sem estado)
// -----------------------------------------------------------------------------

type OccupancyItem = { id: number; name: string; available: number; booked: number; rate: number | null };

type UsageMonth = {
  key: string; // "2026-11-01"
  rows: { id: number; name: string; bookings: number; hours: number }[];
  bookings: number;
  hours: number;
};

type ProfileTotals = { people: number; bookings: number; approved: number; hours: number };

/** Ocupação por espaço, da maior taxa para a menor ("Sem janela" vai para o fim). */
function buildOccupancy(rows: OccupancyRow[]): OccupancyItem[] {
  return rows
    .map((row) => ({
      id: row.space_id,
      name: row.space_name,
      available: toNumber(row.horas_disponiveis),
      booked: toNumber(row.horas_reservadas),
      rate: row.taxa_ocupacao === null ? null : toNumber(row.taxa_ocupacao),
    }))
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || a.name.localeCompare(b.name, "pt-BR"));
}

/**
 * Agrupa o uso mensal por mês, mantendo só os meses que tocam o período escolhido
 * (a API devolve todos os meses do histórico).
 */
function buildUsage(rows: UsageRow[], period: Period): UsageMonth[] {
  const first = monthStart(period.de);
  const last = monthStart(period.ate);
  const months = new Map<string, UsageMonth>();

  for (const row of rows) {
    // "mes" chega como "2026-11-01T03:00:00.000Z" (meia-noite em São Paulo).
    const key = dateKey(row.mes);
    if (key < first || key > last) continue;

    const month = months.get(key) ?? { key, rows: [], bookings: 0, hours: 0 };
    const bookings = toNumber(row.reservas);
    const hours = toNumber(row.horas_uso);
    month.rows.push({ id: row.space_id, name: row.space_name, bookings, hours });
    month.bookings += bookings;
    month.hours += hours;
    months.set(key, month);
  }

  const list = [...months.values()].sort((a, b) => a.key.localeCompare(b.key));
  for (const month of list) month.rows.sort((a, b) => b.hours - a.hours);
  return list;
}

/** Totais de Pessoa física e Empresa. */
function buildProfiles(rows: RequesterRow[]) {
  const empty = (): ProfileTotals => ({ people: 0, bookings: 0, approved: 0, hours: 0 });
  const totals = { PESSOA_FISICA: empty(), EMPRESA: empty() };
  for (const row of rows) {
    const t = totals[row.tipo];
    t.people += 1;
    t.bookings += toNumber(row.total_reservas);
    t.approved += toNumber(row.aprovadas);
    t.hours += toNumber(row.horas_aprovadas);
  }
  return totals;
}

/** Ordena solicitantes por nº de reservas (desempate: horas aprovadas). */
function sortRequesters(rows: RequesterRow[]): RequesterRow[] {
  return [...rows].sort(
    (a, b) =>
      toNumber(b.total_reservas) - toNumber(a.total_reservas) ||
      toNumber(b.horas_aprovadas) - toNumber(a.horas_aprovadas),
  );
}

/** Junta todos os números do relatório a partir da resposta da API. */
function buildReport(data: ReportResponse, period: Period) {
  const occupancy = buildOccupancy(data.occupancy);
  const available = occupancy.reduce((sum, o) => sum + o.available, 0);
  const booked = occupancy.reduce((sum, o) => sum + o.booked, 0);
  const top = occupancy.find((o) => o.rate !== null && o.booked > 0) ?? null;
  return {
    occupancy,
    available,
    booked,
    overallRate: available > 0 ? booked / available : null,
    top,
    usage: buildUsage(data.usage, period),
    peaks: data.peakHours,
    requesters: sortRequesters(data.requesters),
    profiles: buildProfiles(data.requesters),
  };
}

/** "10" → "10:00–11:00" */
const hourRange = (hour: number) =>
  `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00`;

const TIPO_LABEL: Record<RequesterRow["tipo"], string> = {
  PESSOA_FISICA: "Pessoa física",
  EMPRESA: "Empresa",
};

/** Largura da barra em %, limitada a 0–100. */
const barWidth = (value: number, max: number) =>
  `${max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0}%`;

// -----------------------------------------------------------------------------
// Componentes pequenos
// -----------------------------------------------------------------------------

function Bar({ value, max, tone }: { value: number; max: number; tone?: "green" | "orange" }) {
  return (
    <div className={`bar ${tone ?? ""}`} aria-hidden="true">
      <span style={{ width: barWidth(value, max) }} />
    </div>
  );
}

function Section({
  kicker,
  title,
  note,
  onExport,
  exportDisabled,
  children,
}: {
  kicker: string;
  title: string;
  note?: string;
  onExport: () => void;
  exportDisabled: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`panel ${styles.panelSection}`}>
      <header className={`panel-header ${styles.panelHeader}`}>
        <div>
          <p className="panel-kicker">{kicker}</p>
          <h3>{title}</h3>
          {note && <p className={styles.panelNote}>{note}</p>}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm no-print"
          onClick={onExport}
          disabled={exportDisabled}
        >
          <Icon name="download" />
          Exportar CSV
        </button>
      </header>
      {children}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Página
// -----------------------------------------------------------------------------

export default function RelatoriosPage() {
  const { toast } = usePanel();
  const now = useNow();
  const today = now === null ? null : dateKey(now);

  // null = ainda não mexeram: usa "Este mês" calculado a partir de hoje.
  const [chosen, setChosen] = useState<Period | null>(null);
  const period = chosen ?? (today ? presetPeriod("mes", today) : null);

  const invalidMessage = period ? periodError(period) : null;

  // A API usa fim EXCLUSIVO; na tela "Até" é inclusivo, então somamos 1 dia.
  const path =
    period && !invalidMessage ? `/reports?start=${period.de}&end=${addDays(period.ate, 1)}` : null;
  const { data, error, loading, reload } = useApi<ReportResponse>(path);

  // Dados derivados da resposta (o React Compiler já memoriza esse cálculo).
  const report = data && period ? buildReport(data, period) : null;

  if (!today || !period) return <LoadingBlock />;

  // Qual atalho corresponde ao período atual (se algum).
  const activePreset =
    PRESETS.find((p) => {
      const range = presetPeriod(p.value, today);
      return range.de === period.de && range.ate === period.ate;
    })?.value ?? "personalizado";

  const periodLabel = `${formatKey(period.de)} a ${formatKey(period.ate)}`;
  const fileSuffix = `${period.de}_a_${period.ate}`;

  function exportFile(name: string, header: string[], rows: (string | number)[][]) {
    try {
      downloadCsv(`${name}_${fileSuffix}.csv`, header, rows);
    } catch {
      toast("Não foi possível gerar o arquivo CSV.", "error");
    }
  }

  // --- Exportações -----------------------------------------------------------

  const exportOccupancy = (items: OccupancyItem[]) =>
    exportFile(
      "ocupacao_por_espaco",
      ["Espaço", "Horas disponíveis", "Horas reservadas", "Taxa de ocupação (%)"],
      items.map((o) => [
        o.name,
        csvNumber(o.available),
        csvNumber(o.booked),
        o.rate === null ? "Sem janela" : csvNumber(o.rate * 100, 1),
      ]),
    );

  const exportUsage = (months: UsageMonth[]) =>
    exportFile(
      "horas_de_uso_por_mes",
      ["Mês", "Espaço", "Reservas", "Horas de uso"],
      months.flatMap((m) => [
        ...m.rows.map((r) => [formatMonth(m.key), r.name, r.bookings, csvNumber(r.hours)]),
        [formatMonth(m.key), "Total do mês", m.bookings, csvNumber(m.hours)],
      ]),
    );

  const exportPeaks = (peaks: PeakHourRow[]) =>
    exportFile(
      "horarios_de_pico",
      ["Dia da semana", "Horário", "Espaço", "Reservas"],
      peaks.map((p) => [DAY_NAMES[p.day_of_week] ?? "", hourRange(p.hora), p.space_name, toNumber(p.reservas)]),
    );

  const exportRequesters = (rows: RequesterRow[]) =>
    exportFile(
      "perfil_dos_solicitantes",
      ["Solicitante", "Tipo", "Empresa", "Reservas", "Aprovadas", "Recusadas", "Canceladas", "Pendentes", "Horas aprovadas"],
      rows.map((r) => [
        r.user_name,
        TIPO_LABEL[r.tipo],
        r.company_name ?? "",
        toNumber(r.total_reservas),
        toNumber(r.aprovadas),
        toNumber(r.recusadas),
        toNumber(r.canceladas),
        toNumber(r.pendentes),
        csvNumber(toNumber(r.horas_aprovadas)),
      ]),
    );

  // --- Conteúdo --------------------------------------------------------------

  let content: ReactNode;
  if (invalidMessage) {
    content = <Alert tone="error">{invalidMessage}</Alert>;
  } else if (error) {
    content = <ErrorBlock message={error} onRetry={reload} />;
  } else if (!report || loading) {
    content = <LoadingBlock label="Gerando relatório..." />;
  } else {
    const maxMonthHours = Math.max(0, ...report.usage.map((m) => m.hours));
    const maxPeak = Math.max(0, ...report.peaks.map((p) => toNumber(p.reservas)));
    const maxRequester = Math.max(0, ...report.requesters.map((r) => toNumber(r.total_reservas)));

    content = (
      <>
        {/* Indicadores */}
        <div className={`metrics-grid ${styles.metrics}`}>
          <article className="metric-card">
            <div className="metric-icon blue">
              <Icon name="clock" />
            </div>
            <div className="metric-copy">
              <span>Horas disponíveis</span>
              <strong>{formatHours(report.available)}</strong>
            </div>
            <p className="metric-detail">Soma das janelas de todos os espaços</p>
          </article>

          <article className="metric-card">
            <div className="metric-icon green">
              <Icon name="calendar" />
            </div>
            <div className="metric-copy">
              <span>Horas reservadas</span>
              <strong>{formatHours(report.booked)}</strong>
            </div>
            <p className="metric-detail">Reservas aprovadas no período</p>
          </article>

          <article className="metric-card">
            <div className="metric-icon orange">
              <Icon name="chart" />
            </div>
            <div className="metric-copy">
              <span>Taxa de ocupação geral</span>
              <strong>{report.overallRate === null ? "—" : formatPercent(report.overallRate)}</strong>
            </div>
            <p className="metric-detail">
              {report.overallRate === null
                ? "Nenhuma janela de disponibilidade no período"
                : "Horas reservadas ÷ horas disponíveis"}
            </p>
          </article>

          <article className="metric-card">
            <div className="metric-icon blue">
              <Icon name="building" />
            </div>
            <div className="metric-copy">
              <span>Espaço mais ocupado</span>
              <strong className={styles.metricText}>{report.top ? report.top.name : "—"}</strong>
            </div>
            <p className="metric-detail">
              {report.top && report.top.rate !== null
                ? `${formatPercent(report.top.rate)} de ocupação · ${formatHours(report.top.booked)}`
                : "Nenhuma hora reservada no período"}
            </p>
          </article>
        </div>

        {/* Ocupação por espaço */}
        <Section
          kicker="Período selecionado"
          title="Ocupação por espaço"
          note="Horas aprovadas ÷ horas das janelas abertas a clientes. Reservas internas fora da janela podem deixar a taxa acima de 100%."
          onExport={() => exportOccupancy(report.occupancy)}
          exportDisabled={report.occupancy.length === 0}
        >
          {report.occupancy.length === 0 ? (
            <EmptyState icon="building" title="Nenhum espaço encontrado" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Espaço</th>
                    <th className="num">Disponíveis</th>
                    <th className="num">Reservadas (aprovadas)</th>
                    <th>Taxa de ocupação</th>
                  </tr>
                </thead>
                <tbody>
                  {report.occupancy.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <span className="cell-main">{o.name}</span>
                      </td>
                      <td className="num">{formatHours(o.available)}</td>
                      <td className="num">{formatHours(o.booked)}</td>
                      <td>
                        {o.rate === null ? (
                          <Tag>Sem janela</Tag>
                        ) : (
                          <div className={styles.barCell}>
                            <Bar value={o.rate} max={1} tone={o.rate >= 0.7 ? "orange" : "green"} />
                            <span className={styles.barValue}>{formatPercent(o.rate)}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* Horas de uso por mês */}
        <Section
          kicker="Meses do período"
          title="Horas de uso por mês"
          note="Somente reservas aprovadas. Mostra o mês inteiro, mesmo se o período começar ou terminar no meio dele."
          onExport={() => exportUsage(report.usage)}
          exportDisabled={report.usage.length === 0}
        >
          {report.usage.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Sem uso registrado"
              description="Nenhuma reserva aprovada nos meses do período escolhido."
            />
          ) : (
            <>
              <div className={styles.monthBars}>
                {report.usage.map((m) => (
                  <div key={m.key} className={styles.monthBar}>
                    <span>{formatMonth(m.key)}</span>
                    <Bar value={m.hours} max={maxMonthHours} />
                    <span>
                      {formatHours(m.hours)} · {m.bookings} {m.bookings === 1 ? "reserva" : "reservas"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Espaço</th>
                      <th className="num">Reservas</th>
                      <th className="num">Horas de uso</th>
                    </tr>
                  </thead>
                  {report.usage.map((m) => (
                    <tbody key={m.key}>
                      {m.rows.map((r, index) => (
                        <tr key={r.id}>
                          {index === 0 && (
                            <td rowSpan={m.rows.length + 1}>
                              <span className="cell-main">{formatMonth(m.key)}</span>
                            </td>
                          )}
                          <td>{r.name}</td>
                          <td className="num">{r.bookings}</td>
                          <td className="num">{formatHours(r.hours)}</td>
                        </tr>
                      ))}
                      <tr className={styles.totalRow}>
                        <td>Total do mês</td>
                        <td className="num">{m.bookings}</td>
                        <td className="num">{formatHours(m.hours)}</td>
                      </tr>
                    </tbody>
                  ))}
                </table>
              </div>
            </>
          )}
        </Section>

        {/* Horários de pico */}
        <Section
          kicker="Top 10"
          title="Horários de pico"
          note="Considera todo o histórico de reservas aprovadas, não apenas o período selecionado."
          onExport={() => exportPeaks(report.peaks)}
          exportDisabled={report.peaks.length === 0}
        >
          {report.peaks.length === 0 ? (
            <EmptyState icon="clock" title="Ainda não há reservas para calcular os horários de pico" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dia da semana</th>
                    <th>Horário</th>
                    <th>Espaço</th>
                    <th>Reservas</th>
                  </tr>
                </thead>
                <tbody>
                  {report.peaks.map((p) => (
                    <tr key={`${p.space_id}-${p.day_of_week}-${p.hora}`}>
                      <td>
                        <span className="cell-main">{DAY_NAMES[p.day_of_week]}</span>
                      </td>
                      <td>{hourRange(p.hora)}</td>
                      <td>{p.space_name}</td>
                      <td>
                        <div className={styles.barCell}>
                          <Bar value={toNumber(p.reservas)} max={maxPeak} tone="orange" />
                          <span className={styles.barValue}>{toNumber(p.reservas)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* Perfil dos solicitantes */}
        <Section
          kicker="Solicitantes"
          title="Perfil dos solicitantes"
          note="Considera todo o histórico de reservas, não apenas o período selecionado."
          onExport={() => exportRequesters(report.requesters)}
          exportDisabled={report.requesters.length === 0}
        >
          {report.requesters.length === 0 ? (
            <EmptyState icon="users" title="Nenhum solicitante fez reservas ainda" />
          ) : (
            <>
              <div className={styles.profileGrid}>
                {(["PESSOA_FISICA", "EMPRESA"] as const).map((tipo) => {
                  const t = report.profiles[tipo];
                  return (
                    <div key={tipo} className={styles.profileCard}>
                      <h4>
                        {TIPO_LABEL[tipo]}{" "}
                        <span className="muted">
                          ({t.people} {t.people === 1 ? "solicitante" : "solicitantes"})
                        </span>
                      </h4>
                      <dl className={styles.profileStats}>
                        <div>
                          <dt>Reservas</dt>
                          <dd>{t.bookings}</dd>
                        </div>
                        <div>
                          <dt>Aprovadas</dt>
                          <dd>{t.approved}</dd>
                        </div>
                        <div>
                          <dt>Taxa de aprovação</dt>
                          <dd>{t.bookings > 0 ? formatPercent(t.approved / t.bookings) : "—"}</dd>
                        </div>
                        <div>
                          <dt>Horas aprovadas</dt>
                          <dd>{formatHours(t.hours)}</dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>

              <h4 className={styles.subTitle}>Top 5 por número de reservas</h4>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Solicitante</th>
                      <th>Tipo</th>
                      <th>Reservas</th>
                      <th className="num">Aprovadas</th>
                      <th className="num">Horas aprovadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.requesters.slice(0, 5).map((r) => (
                      <tr key={r.user_id}>
                        <td>
                          <span className="cell-main">{r.user_name}</span>
                          {r.company_name && <span className="cell-sub">{r.company_name}</span>}
                        </td>
                        <td>
                          <Tag tone={r.tipo === "EMPRESA" ? "blue" : "gray"}>{TIPO_LABEL[r.tipo]}</Tag>
                        </td>
                        <td>
                          <div className={styles.barCell}>
                            <Bar value={toNumber(r.total_reservas)} max={maxRequester} />
                            <span className={styles.barValue}>{toNumber(r.total_reservas)}</span>
                          </div>
                        </td>
                        <td className="num">{toNumber(r.aprovadas)}</td>
                        <td className="num">{formatHours(toNumber(r.horas_aprovadas))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Section>
      </>
    );
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Uso dos espaços</h2>
          <p>Período: {periodLabel} (datas no horário de Brasília)</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary no-print"
          onClick={() => window.print()}
          disabled={!report || loading || Boolean(invalidMessage)}
        >
          <Icon name="printer" />
          Imprimir
        </button>
      </div>

      {/* Seletor de período (não aparece na impressão) */}
      <div className="toolbar no-print">
        <ChipGroup<PresetId | "personalizado">
          label="Atalhos de período"
          value={activePreset}
          options={PRESETS}
          onChange={(value) => {
            if (value !== "personalizado") setChosen(presetPeriod(value, today));
          }}
        />
        <div className="toolbar-spacer" />
        <div className={styles.periodFields}>
          <Field label="De">
            <input
              className="input"
              type="date"
              value={period.de}
              max={period.ate || undefined}
              onChange={(e) => setChosen({ ...period, de: e.target.value })}
            />
          </Field>
          <Field label="Até">
            <input
              className="input"
              type="date"
              value={period.ate}
              min={period.de || undefined}
              onChange={(e) => setChosen({ ...period, ate: e.target.value })}
            />
          </Field>
        </div>
      </div>

      {content}
    </>
  );
}
