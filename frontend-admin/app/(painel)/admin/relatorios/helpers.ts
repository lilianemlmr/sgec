// Funções auxiliares da tela de Relatórios: períodos e exportação CSV.

import { addDays, formatDate } from "@/lib/format";

/** Período escolhido na tela. As duas datas são INCLUSIVAS ("YYYY-MM-DD"). */
export type Period = { de: string; ate: string };

export type PresetId = "mes" | "mes_passado" | "tres_meses" | "ano";

export const PRESETS: { value: PresetId; label: string }[] = [
  { value: "mes", label: "Este mês" },
  { value: "mes_passado", label: "Mês passado" },
  { value: "tres_meses", label: "Últimos 3 meses" },
  { value: "ano", label: "Este ano" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Primeiro dia do mês de `key` deslocado `offset` meses: ("2026-12-04", -1) → "2026-11-01". */
export function monthStart(key: string, offset = 0): string {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7)) - 1; // 0 = janeiro
  const total = year * 12 + month + offset;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}-01`;
}

/** Último dia do mês de `key` deslocado `offset` meses. */
const monthEnd = (key: string, offset = 0) => addDays(monthStart(key, offset + 1), -1);

/** Calcula o período de um atalho a partir de "hoje" (chave em São Paulo). */
export function presetPeriod(preset: PresetId, today: string): Period {
  switch (preset) {
    case "mes":
      return { de: monthStart(today), ate: monthEnd(today) };
    case "mes_passado":
      return { de: monthStart(today, -1), ate: monthEnd(today, -1) };
    case "tres_meses":
      return { de: monthStart(today, -2), ate: monthEnd(today) };
    case "ano":
      return { de: `${today.slice(0, 4)}-01-01`, ate: `${today.slice(0, 4)}-12-31` };
  }
}

/** Maior período aceito (em dias) para não pesar o banco com consultas enormes. */
export const MAX_PERIOD_DAYS = 3 * 366;

/** Quantidade de dias entre duas chaves "YYYY-MM-DD" (b - a). */
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Chave "YYYY-MM-DD" válida e com ano razoável (evita datas pela metade enquanto o usuário digita o ano). */
const isValidKey = (key: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const year = Number(key.slice(0, 4));
  return year >= 2000 && year <= 2100 && !Number.isNaN(Date.parse(`${key}T12:00:00Z`));
};

/** Valida o período escolhido. Devolve a mensagem de erro ou null se estiver tudo certo. */
export function periodError(period: Period): string | null {
  if (!period.de || !period.ate) return "Preencha as datas De e Até.";
  if (!isValidKey(period.de) || !isValidKey(period.ate)) {
    return "Informe datas válidas entre os anos 2000 e 2100.";
  }
  if (period.de > period.ate) {
    return "A data inicial (De) precisa ser anterior ou igual à data final (Até).";
  }
  if (daysBetween(period.de, period.ate) + 1 > MAX_PERIOD_DAYS) {
    return "Escolha um período de no máximo 3 anos.";
  }
  return null;
}

/** "2026-12-04" → "04/12/2026" (meio-dia em São Paulo para não "voltar" um dia). */
export const formatKey = (key: string) => formatDate(`${key}T12:00:00-03:00`);

/** 13.5 → "13,5" (para planilhas em português). */
export const csvNumber = (value: number, digits = 2) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: digits, useGrouping: false });

/**
 * Gera e baixa um arquivo CSV.
 * Usa ';' como separador e BOM UTF-8 para o Excel em português abrir os acentos certinho.
 */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const escape = (value: string | number) => {
    let text = String(value);
    // Texto que começa com = + - @ vira fórmula no Excel: prefixamos com ' por segurança.
    if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
    return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [header, ...rows].map((row) => row.map(escape).join(";"));
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Libera a memória depois que o navegador começou o download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
