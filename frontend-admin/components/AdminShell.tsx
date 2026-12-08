"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { clearSession, parseSession, readSessionRaw, subscribeSession, type Session } from "@/lib/session";
import { initials } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { PendingBooking } from "@/lib/types";
import { useNotificacoes } from "@/lib/useNotificacoes";
import { Icon, type IconName } from "./Icon";
import { NotificationBell } from "./NotificationBell";
import { LoadingBlock } from "./ui";

// -----------------------------------------------------------------------------
// Sessão
// -----------------------------------------------------------------------------

/** undefined = ainda não sabemos (prerender/hidratação); null = sem login. */
export function useSession(): Session | null | undefined {
  const raw = useSyncExternalStore(subscribeSession, readSessionRaw, () => undefined);
  return useMemo(() => (raw === undefined ? undefined : parseSession(raw)), [raw]);
}

// -----------------------------------------------------------------------------
// Contexto do painel: usuário logado, avisos (toast) e contador de pendentes
// -----------------------------------------------------------------------------

type ToastTone = "success" | "error" | "info";
type Toast = { id: number; message: string; tone: ToastTone };

type PanelContextValue = {
  session: Session;
  /** Mostra um aviso rápido no canto da tela. */
  toast: (message: string, tone?: ToastTone, duration?: number) => void;
  /** Recarrega o número de pendentes do menu (chame depois de aprovar/recusar). */
  refreshPending: () => void;
  pendingCount: number | undefined;
};

const PanelContext = createContext<PanelContextValue | null>(null);

export function usePanel(): PanelContextValue {
  const value = useContext(PanelContext);
  if (!value) throw new Error("usePanel precisa estar dentro do AdminShell");
  return value;
}

// -----------------------------------------------------------------------------
// Menu
// -----------------------------------------------------------------------------

type NavItem = { href: string; label: string; icon: IconName; title: string; subtitle: string; badge?: boolean };

const NAV: NavItem[] = [
  { href: "/", label: "Visão geral", icon: "dashboard", title: "Visão geral", subtitle: "Bem-vindo(a) de volta" },
  {
    href: "/admin/aprovacoes",
    label: "Aprovações",
    icon: "approvals",
    title: "Aprovações",
    subtitle: "Pedidos por ordem de chegada. Toda recusa precisa de justificativa.",
    badge: true,
  },
  {
    href: "/admin/reservas",
    label: "Reservas",
    icon: "bookings",
    title: "Todas as reservas",
    subtitle: "Consulte, filtre e exporte as reservas dos espaços",
  },
  {
    href: "/admin/agenda",
    label: "Agenda",
    icon: "calendar",
    title: "Agenda dos espaços",
    subtitle: "Ocupação de cada espaço na semana",
  },
  {
    href: "/admin/espacos",
    label: "Espaços",
    icon: "building",
    title: "Espaços",
    subtitle: "Salas, laboratórios e coworking, com equipamentos e horários",
  },
  {
    href: "/admin/solicitantes",
    label: "Solicitantes",
    icon: "users",
    title: "Solicitantes",
    subtitle: "Pessoas e empresas que fazem reservas",
  },
  {
    href: "/admin/relatorios",
    label: "Relatórios",
    icon: "chart",
    title: "Relatórios",
    subtitle: "Ocupação e uso dos espaços no período",
  },
];

/** Tempo que o aviso de notificação fica na tela. */
const AVISO_NOTIFICACAO_MS = 5000;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

// -----------------------------------------------------------------------------
// Shell
// -----------------------------------------------------------------------------

export function AdminShell({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session === null) router.replace("/login");
  }, [session, router]);

  if (session === undefined || session === null) {
    return (
      <div className="fullscreen-center">
        <LoadingBlock label={session === null ? "Redirecionando para o login..." : "Carregando painel..."} />
      </div>
    );
  }

  if (session.user.role !== "ADMIN") {
    return (
      <div className="fullscreen-center">
        <div className="login-card">
          <h1>Acesso restrito</h1>
          <p className="login-subtitle">
            O painel administrativo é exclusivo para o perfil ADMIN. Você entrou como{" "}
            <strong>{session.user.email}</strong> ({session.user.role}).
          </p>
          <button className="btn btn-primary btn-block" type="button" onClick={() => clearSession()}>
            Sair e entrar com outra conta
          </button>
        </div>
      </div>
    );
  }

  return <Panel session={session}>{children}</Panel>;
}

function Panel({ session, children }: { session: Session; children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pending = useApi<PendingBooking[]>("/bookings/pending");
  const pendingCount = pending.data?.length;
  const refreshPending = pending.reload;

  const toast = useCallback((message: string, tone: ToastTone = "success", duration = 4500) => {
    const id = Math.floor(performance.now() * 1000);
    setToasts((list) => [...list, { id, message, tone }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), duration);
  }, []);

  // Notificação em tempo real: aviso de 5 s no canto e atualiza o contador de pendentes do menu.
  const notificacoes = useNotificacoes((n) => {
    toast(n.mensagem, "info", AVISO_NOTIFICACAO_MS);
    refreshPending();
  });

  const contextValue = useMemo(
    () => ({ session, toast, refreshPending, pendingCount }),
    [session, toast, refreshPending, pendingCount],
  );

  const current = NAV.find((item) => isActive(pathname, item.href));
  const closeMenu = () => setMenuOpen(false);

  return (
    <PanelContext.Provider value={contextValue}>
      <div className="app-shell">
        <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
          <div className="brand">
            <img className="brand-logo" src="/abadeus-simbolo.png" alt="" />
            <div>
              <strong>ABADEUS</strong>
              <span>GESTÃO DE ESPAÇOS</span>
            </div>
          </div>

          <nav className="navigation" aria-label="Menu principal">
            {NAV.map((item) => (
              <Link
                key={item.href}
                className={`nav-item ${isActive(pathname, item.href) ? "active" : ""}`}
                href={item.href}
                onClick={closeMenu}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
              >
                <Icon name={item.icon} />
                {item.label}
                {item.badge && pendingCount ? <span className="nav-badge">{pendingCount}</span> : null}
              </Link>
            ))}
          </nav>

          <div className="profile-wrap">
            {profileOpen && (
              <div className="profile-menu">
                <button
                  type="button"
                  onClick={() => {
                    clearSession();
                  }}
                >
                  <Icon name="logout" />
                  Sair
                </button>
              </div>
            )}
            <button
              className="profile-card"
              type="button"
              aria-label="Abrir menu do perfil"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((open) => !open)}
            >
              <div className="avatar">{initials(session.user.name)}</div>
              <div className="profile-text">
                <strong>{session.user.name}</strong>
                <span>{session.user.email}</span>
              </div>
              <Icon className="profile-chevron" name="chevronRight" />
            </button>
          </div>
        </aside>

        {menuOpen && <button className="sidebar-backdrop" type="button" aria-label="Fechar menu" onClick={closeMenu} />}

        <main className="main-content">
          <header className="topbar">
            <button className="menu-button" type="button" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
              <Icon name="menu" />
            </button>
            <div>
              <p className="eyebrow">Painel administrativo</p>
              <h1>{pathname === "/" ? `Olá, ${session.user.name.trim().split(/\s+/)[0]}!` : (current?.title ?? "ABADEUS")}</h1>
              {current && <p className="topbar-subtitle">{current.subtitle}</p>}
            </div>
            <div className="topbar-actions">
              <NotificationBell {...notificacoes} />
              {pathname !== "/admin/agenda" && (
                <Link className="new-button" href="/admin/agenda">
                  <Icon name="plus" />
                  Nova reserva
                </Link>
              )}
            </div>
          </header>

          <div className="page-content">{children}</div>
        </main>
      </div>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <Icon name={t.tone === "success" ? "checkCircle" : t.tone === "error" ? "alert" : "info"} />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </PanelContext.Provider>
  );
}