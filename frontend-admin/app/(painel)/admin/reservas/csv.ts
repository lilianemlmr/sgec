// Exportação das reservas filtradas para CSV (abre direto no Excel em português).

import { STATUS_LABEL, dateKey, durationHours, formatDateTime } from "@/lib/format";
import type { BookingWithNames } from "@/lib/types";

/** Coloca o valor entre aspas quando precisa (separador, aspas ou quebra de linha). */
function cell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[";\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Monta o conteúdo do CSV com separador ";" (padrão do Excel no Brasil). */
export function bookingsToCsv(rows: BookingWithNames[]): string {
  const header = [
    "ID",
    "Solicitante",
    "Espaço",
    "Início",
    "Fim",
    "Duração (h)",
    "Status",
    "Observações",
    "Motivo da recusa",
    "Criada em",
    "Atualizada em",
  ];
  const lines = rows.map((b) =>
    [
      b.id,
      b.user_name,
      b.space_name,
      formatDateTime(b.start_datetime),
      formatDateTime(b.end_datetime),
      // vírgula decimal para o Excel entender como número
      durationHours(b.start_datetime, b.end_datetime).toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
      STATUS_LABEL[b.status],
      b.notes,
      b.rejection_reason,
      formatDateTime(b.created_at),
      formatDateTime(b.updated_at),
    ]
      .map(cell)
      .join(";"),
  );
  return [header.map(cell).join(";"), ...lines].join("\r\n");
}

/** Gera o arquivo e dispara o download no navegador. */
export function downloadBookingsCsv(rows: BookingWithNames[]) {
  // "\uFEFF" = BOM UTF-8, para o Excel não estragar os acentos
  const blob = new Blob(["\uFEFF" + bookingsToCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reservas-${dateKey(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // libera a memória depois que o navegador já começou o download
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
