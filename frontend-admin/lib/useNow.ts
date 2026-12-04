"use client";

import { useSyncExternalStore } from "react";

// "Agora" arredondado ao minuto, sem quebrar a hidratação:
// no servidor/prerender devolve null; no navegador devolve o timestamp.
// (Chamar Date.now() direto no render é proibido pela regra react-hooks/purity.)

const MINUTE = 60_000;

function subscribe(callback: () => void) {
  const id = window.setInterval(callback, MINUTE);
  return () => window.clearInterval(id);
}

const getSnapshot = () => Math.floor(Date.now() / MINUTE) * MINUTE;
const getServerSnapshot = () => null;

/** Timestamp (ms) atual, atualizado a cada minuto; null antes de hidratar. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
