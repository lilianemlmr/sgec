"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";

type State<T> = {
  key: string | null;
  data?: T;
  error?: string;
};

/**
 * Busca dados da API (GET) em um Client Component.
 *
 * - `path` null = não busca (ex.: esperando o usuário escolher algo).
 * - `reload()` busca de novo mantendo os dados antigos na tela.
 * - `mutate(fn)` altera os dados localmente (ex.: tirar da lista uma reserva aprovada).
 */
export function useApi<T>(path: string | null) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<State<T>>({ key: null });
  const key = path ? `${path}#${nonce}` : null;

  useEffect(() => {
    if (!path || !key) return;
    let active = true;
    api<T>(path).then(
      (data) => {
        if (active) setState({ key, data });
      },
      (error) => {
        if (active) setState((prev) => ({ key, data: prev.data, error: errorMessage(error) }));
      },
    );
    return () => {
      active = false;
    };
  }, [path, key]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const mutate = useCallback((updater: (current: T | undefined) => T | undefined) => {
    setState((prev) => ({ ...prev, data: updater(prev.data) }));
  }, []);

  const loading = key !== null && state.key !== key;

  return {
    data: state.data,
    error: loading ? undefined : state.error,
    loading,
    reload,
    mutate,
  };
}
