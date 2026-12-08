"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatShortDate, formatTime } from "@/lib/format";
import type { Notificacao } from "@/lib/types";
import type { StatusConexao } from "@/lib/useNotificacoes";
import { useNow } from "@/lib/useNow";
import { Icon } from "./Icon";

type Props = {
  lista: Notificacao[];
  naoLidas: number;
  status: StatusConexao;
  erro?: string;
  reconectar: () => void;
  marcarLida: (id: number) => void;
  marcarTodasLidas: () => void;
};

type Aba = "nao-lidas" | "todas";

const STATUS_TEXTO: Record<StatusConexao, string> = {
  "ao-vivo": "Ao vivo",
  conectando: "Conectando...",
  offline: "Desconectado",
};

/** "agora", "há 5 min", "há 2 h" ou "07 de dez · 14:30". */
function quando(iso: string, agora: number | null): string {
  const data = new Date(iso);
  if (agora !== null) {
    const minutos = Math.floor((agora - data.getTime()) / 60_000);
    if (minutos < 1) return "agora";
    if (minutos < 60) return `há ${minutos} min`;
    if (minutos < 24 * 60) return `há ${Math.floor(minutos / 60)} h`;
  }
  return `${formatShortDate(data)} · ${formatTime(data)}`;
}

/** Sininho do topo: contador de não lidas e aba com as notificações de reservas. */
export function NotificationBell({ lista, naoLidas, status, erro, reconectar, marcarLida, marcarTodasLidas }: Props) {
  const router = useRouter();
  const agora = useNow();
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<Aba>("nao-lidas");
  const caixa = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!aberto) return;
    const clique = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("mousedown", clique);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clique);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const visiveis = aba === "nao-lidas" ? lista.filter((n) => !n.lida) : lista;

  const abrir = (n: Notificacao) => {
    if (!n.lida) marcarLida(n.id);
    setAberto(false);
    router.push(n.tipo === "reserva_criada" ? "/admin/aprovacoes" : "/admin/reservas");
  };

  return (
    <div className="notif-wrap" ref={caixa}>
      <button
        className="icon-button"
        type="button"
        aria-label={naoLidas ? `Notificações (${naoLidas} não lidas)` : "Notificações"}
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <Icon name="bell" />
        {naoLidas > 0 && <span className="notif-count">{naoLidas > 9 ? "9+" : naoLidas}</span>}
      </button>

      {aberto && (
        <div className="notif-panel" role="dialog" aria-label="Notificações">
          <div className="notif-header">
            <div>
              <strong>Notificações</strong>
              <span className={`notif-status notif-status-${status}`}>
                <span className="notif-status-dot" />
                {STATUS_TEXTO[status]}
                {status === "offline" && (
                  <button type="button" className="notif-link" onClick={reconectar}>
                    tentar de novo
                  </button>
                )}
              </span>
            </div>
            {naoLidas > 0 && (
              <button type="button" className="notif-link" onClick={marcarTodasLidas}>
                Marcar todas como lidas
              </button>
            )}
          </div>

          <div className="notif-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={aba === "nao-lidas"}
              className={aba === "nao-lidas" ? "active" : ""}
              onClick={() => setAba("nao-lidas")}
            >
              Não lidas{naoLidas > 0 ? ` (${naoLidas})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === "todas"}
              className={aba === "todas" ? "active" : ""}
              onClick={() => setAba("todas")}
            >
              Todas
            </button>
          </div>

          {erro && <p className="notif-erro">{erro}</p>}

          {visiveis.length === 0 ? (
            <p className="notif-vazio">
              {aba === "nao-lidas" ? "Nenhuma notificação nova." : "Nenhuma notificação ainda."}
            </p>
          ) : (
            <ul className="notif-list">
              {visiveis.map((n) => {
                const cancelada = n.tipo === "reserva_cancelada";
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`notif-item ${n.lida ? "" : "notif-item-nova"}`}
                      onClick={() => abrir(n)}
                    >
                      <span className={`notif-icon ${cancelada ? "notif-icon-cancelada" : "notif-icon-criada"}`}>
                        <Icon name={cancelada ? "x" : "plus"} />
                      </span>
                      <span className="notif-body">
                        <span className="notif-tipo">{cancelada ? "Reserva cancelada" : "Nova reserva"}</span>
                        <span className="notif-msg">{n.mensagem}</span>
                        <span className="notif-time">{quando(n.criada_em, agora)}</span>
                      </span>
                      {!n.lida && <span className="notif-unread" aria-label="Não lida" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Link className="notif-footer" href="/admin/aprovacoes" onClick={() => setAberto(false)}>
            Ver pedidos pendentes
            <Icon name="chevronRight" />
          </Link>
        </div>
      )}
    </div>
  );
}
