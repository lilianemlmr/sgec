"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { API_URL, api, errorMessage } from "./api";
import { getToken } from "./session";
import type { Notificacao } from "./types";

// Notificações em tempo real do admin (reserva criada ou cancelada por um solicitante).
//
// 1. Ao abrir o painel, busca as últimas notificações em GET /admin/notificacoes.
// 2. Abre um EventSource em /admin/notificacoes/stream?token=... (o EventSource não
//    manda o header Authorization, por isso o token vai na URL).
// 3. Cada evento "notificacao" entra no topo da lista e chama onNova (toast etc.).
// Se a conexão cair, o navegador reconecta sozinho; ao voltar, a lista é recarregada
// para pegar o que chegou enquanto estava fora.

export type StatusConexao = "conectando" | "ao-vivo" | "offline";

const LIMITE = 50;

export function useNotificacoes(onNova: (notificacao: Notificacao) => void) {
  const [lista, setLista] = useState<Notificacao[]>([]);
  const [status, setStatus] = useState<StatusConexao>("conectando");
  const [erro, setErro] = useState<string>();
  // Muda para abrir uma conexão nova quando o navegador desiste (ex.: API fora do ar no 1º acesso).
  const [tentativa, setTentativa] = useState(0);

  const avisar = useEffectEvent((notificacao: Notificacao) => onNova(notificacao));

  const carregar = useCallback(() => {
    api<Notificacao[]>("/admin/notificacoes").then(
      (dados) => {
        setLista(dados);
        setErro(undefined);
      },
      (error) => setErro(errorMessage(error)),
    );
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    carregar();

    const stream = new EventSource(`${API_URL}/admin/notificacoes/stream?token=${encodeURIComponent(token)}`);
    let caiu = false;

    stream.onopen = () => {
      setStatus("ao-vivo");
      if (caiu) {
        caiu = false;
        carregar();
      }
    };

    stream.onerror = () => {
      caiu = true;
      setStatus(stream.readyState === EventSource.CLOSED ? "offline" : "conectando");
    };

    stream.addEventListener("notificacao", (evento) => {
      let notificacao: Notificacao;
      try {
        notificacao = { ...(JSON.parse((evento as MessageEvent<string>).data) as Notificacao), lida: false };
      } catch {
        return;
      }
      setLista((atual) =>
        atual.some((n) => n.id === notificacao.id) ? atual : [notificacao, ...atual].slice(0, LIMITE),
      );
      avisar(notificacao);
    });

    return () => stream.close();
  }, [carregar, tentativa]);

  const reconectar = useCallback(() => {
    setStatus("conectando");
    setTentativa((n) => n + 1);
  }, []);

  const marcarLida = useCallback(
    (id: number) => {
      setLista((atual) => atual.map((n) => (n.id === id ? { ...n, lida: true } : n)));
      api(`/admin/notificacoes/${id}/lida`, { method: "PATCH" }).catch(carregar);
    },
    [carregar],
  );

  const marcarTodasLidas = useCallback(() => {
    const ids = lista.filter((n) => !n.lida).map((n) => n.id);
    if (ids.length === 0) return;
    setLista((atual) => atual.map((n) => ({ ...n, lida: true })));
    Promise.all(ids.map((id) => api(`/admin/notificacoes/${id}/lida`, { method: "PATCH" }))).catch(carregar);
  }, [lista, carregar]);

  return {
    lista,
    naoLidas: lista.filter((n) => !n.lida).length,
    status,
    erro,
    reconectar,
    marcarLida,
    marcarTodasLidas,
  };
}
