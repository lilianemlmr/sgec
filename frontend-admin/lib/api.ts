// Cliente HTTP da API do SGEC.
// A URL vem de NEXT_PUBLIC_API_URL (ver .env.example); padrão http://localhost:3000.

import { clearSession, getToken } from "./session";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Não anexar o token (ex.: login). */
  anonymous?: boolean;
};

/**
 * Faz uma requisição à API e devolve o JSON já tipado.
 * Erros viram ApiError com a mensagem que a API mandou em { error }.
 * 401 em rota autenticada encerra a sessão (o layout redireciona para /login).
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, anonymous = false } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (!anonymous) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      `Não foi possível conectar à API (${API_URL}). Verifique se o backend está rodando.`,
      0,
    );
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : null) ?? `Erro ${response.status} ao acessar a API`;

    if (response.status === 401 && !anonymous) clearSession();
    throw new ApiError(message, response.status);
  }

  return data as T;
}

/** Mensagem amigável de qualquer erro. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Erro inesperado";
}
