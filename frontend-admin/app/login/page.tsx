"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "@/components/AdminShell";
import { Icon } from "@/components/Icon";
import { Alert } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { saveSession } from "@/lib/session";
import type { LoginResponse } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Já logado como admin? Vai direto para o painel.
  useEffect(() => {
    if (session?.user.role === "ADMIN") router.replace("/");
  }, [session, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await api<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
        anonymous: true,
      });
      if (result.user.role !== "ADMIN") {
        setError("Este painel é exclusivo para administradores. Use uma conta com perfil ADMIN.");
        return;
      }
      saveSession({ token: result.token, user: result.user });
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="brand login-brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>SGEC</strong>
            <span>Administração</span>
          </div>
        </div>

        <h1>Entrar no painel</h1>
        <p className="login-subtitle">Acesso restrito à equipe de gestão dos espaços.</p>

        {error && <Alert tone="error">{error}</Alert>}

        <label className="field">
          <span className="field-label">E-mail</span>
          <div className="input-icon">
            <Icon name="mail" />
            <input
              className="input"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="gestor@sgec.local"
            />
          </div>
        </label>

        <label className="field">
          <span className="field-label">Senha</span>
          <div className="input-icon">
            <Icon name="lock" />
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
        </label>

        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
