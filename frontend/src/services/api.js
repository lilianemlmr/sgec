export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function api(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Tente novamente em instantes.');
  }

  if (response.status === 401 && token) {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    window.dispatchEvent(new Event('sessao-expirada'));
    throw new Error('Sua sessão expirou. Entre novamente.');
  }

  const texto = await response.text();
  let data = null;

  try {
    data = texto ? JSON.parse(texto) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Não foi possível concluir a operação.');
  }

  return data;
}