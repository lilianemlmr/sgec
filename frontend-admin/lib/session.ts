// Sessão do admin guardada no localStorage (token JWT + dados básicos do usuário).
// Lida com useSyncExternalStore para não precisar de setState dentro de useEffect.

import type { SessionUser } from "./types";

const KEY = "sgec-admin-session";
const EVENT = "sgec-session-change";

export type Session = {
  token: string;
  user: SessionUser;
};

export function readSessionRaw(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(KEY);
}

export function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    if (!parsed?.token || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return parseSession(readSessionRaw())?.token ?? null;
}

export function saveSession(session: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession() {
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSession(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
