import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL, api } from '../services/api';

const LIMITE = 50;

export function useNotificacoes(usuarioId, aoChegar) {
  const [lista, setLista] = useState([]);
  const avisar = useRef(aoChegar);

  useEffect(() => {
    avisar.current = aoChegar;
  });

  const carregar = useCallback(() => {
    api('/notificacoes')
      .then(setLista)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!usuarioId || !token) return;

    carregar();

    const stream = new EventSource(`${API_URL}/notificacoes/stream?token=${encodeURIComponent(token)}`);
    let caiu = false;

    stream.onopen = () => {
      if (caiu) {
        caiu = false;
        carregar();
      }
    };

    stream.onerror = () => {
      caiu = true;
    };

    stream.addEventListener('notificacao', (evento) => {
      let notificacao;
      try {
        notificacao = { ...JSON.parse(evento.data), lida: false };
      } catch {
        return;
      }
      setLista((atual) =>
        atual.some((n) => n.id === notificacao.id) ? atual : [notificacao, ...atual].slice(0, LIMITE)
      );
      avisar.current(notificacao);
    });

    return () => stream.close();
  }, [usuarioId, carregar]);

  const marcarLida = useCallback(
    (id) => {
      setLista((atual) => atual.map((n) => (n.id === id ? { ...n, lida: true } : n)));
      api(`/notificacoes/${id}/lida`, { method: 'PATCH' }).catch(carregar);
    },
    [carregar]
  );

  const marcarTodasLidas = useCallback(() => {
    const ids = lista.filter((n) => !n.lida).map((n) => n.id);
    if (ids.length === 0) return;
    setLista((atual) => atual.map((n) => ({ ...n, lida: true })));
    Promise.all(ids.map((id) => api(`/notificacoes/${id}/lida`, { method: 'PATCH' }))).catch(carregar);
  }, [lista, carregar]);

  return {
    lista: usuarioId ? lista : [],
    naoLidas: usuarioId ? lista.filter((n) => !n.lida).length : 0,
    marcarLida,
    marcarTodasLidas
  };
}
