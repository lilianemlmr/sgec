import { useState } from 'react';
import Icone from './Icone';
import Sino from './Sino';
import { iniciais } from '../utils/formatacao';

const MENU = [
  { pagina: 'inicio', nome: 'Início', icone: 'home', titulo: 'Início', grupo: ['inicio'] },
  {
    pagina: 'espacos',
    nome: 'Espaços',
    icone: 'building',
    titulo: 'Espaços',
    grupo: ['espacos', 'agenda', 'reserva']
  },
  {
    pagina: 'agendamentos',
    nome: 'Meus agendamentos',
    icone: 'bookings',
    titulo: 'Meus agendamentos',
    grupo: ['agendamentos', 'detalhe']
  },
  { pagina: 'conta', nome: 'Minha conta', icone: 'user', titulo: 'Minha conta', grupo: ['conta'] }
];

const SUBTITULOS = {
  inicio: 'Bem-vindo(a) ao sistema de reservas da ABADEUS'
};

const TITULOS = {
  agenda: 'Agenda do espaço',
  reserva: 'Solicitar reserva',
  detalhe: 'Detalhes da reserva'
};

function Layout({ usuario, paginaAtual, navegar, sair, avisos, notificacoes, abrirReserva, children }) {
  const [menuAberto, setMenuAberto] = useState(false);
  const [perfilAberto, setPerfilAberto] = useState(false);

  const itemAtual = MENU.find((item) => item.grupo.includes(paginaAtual));
  const ehInicio = paginaAtual === 'inicio';
  const titulo = ehInicio
    ? `Olá, ${usuario.name.split(' ')[0]}!`
    : TITULOS[paginaAtual] || itemAtual?.titulo || 'ABADEUS';

  function irPara(pagina) {
    setMenuAberto(false);
    navegar(pagina);
  }

  return (
    <>
      <div className="app-shell">
        <aside className={`sidebar ${menuAberto ? 'sidebar-open' : ''}`}>
          <div className="brand">
            <img className="brand-logo" src="/abadeus-simbolo.png" alt="" />
            <div>
              <strong>ABADEUS</strong>
              <span>Gestão de Espaços</span>
            </div>
          </div>

          <nav className="navigation" aria-label="Menu principal">
            {MENU.map((item) => {
              const ativo = item === itemAtual;

              return (
                <button
                  key={item.pagina}
                  type="button"
                  className={`nav-item ${ativo ? 'active' : ''}`}
                  aria-current={ativo ? 'page' : undefined}
                  onClick={() => irPara(item.pagina)}
                >
                  <Icone nome={item.icone} />
                  {item.nome}
                </button>
              );
            })}
          </nav>

          <div className="profile-wrap">
            {perfilAberto && (
              <div className="profile-menu">
                <button type="button" onClick={sair}>
                  <Icone nome="logout" />
                  Sair
                </button>
              </div>
            )}

            <button
              className="profile-card"
              type="button"
              aria-label="Abrir menu do perfil"
              aria-expanded={perfilAberto}
              onClick={() => setPerfilAberto((aberto) => !aberto)}
            >
              <div className="avatar">{iniciais(usuario.name)}</div>
              <div className="profile-text">
                <strong>{usuario.name}</strong>
                <span>{usuario.email}</span>
              </div>
              <Icone className="profile-chevron" nome="chevronRight" />
            </button>
          </div>
        </aside>

        {menuAberto && (
          <button
            className="sidebar-backdrop"
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuAberto(false)}
          />
        )}

        <main className="main-content">
          <header className="topbar">
            <button
              className="menu-button"
              type="button"
              aria-label="Abrir menu"
              onClick={() => setMenuAberto(true)}
            >
              <Icone nome="menu" />
            </button>

            <div>
              <h1>{titulo}</h1>
              {SUBTITULOS[paginaAtual] && <p className="topbar-subtitle">{SUBTITULOS[paginaAtual]}</p>}
            </div>

            <div className="topbar-actions">
              <Sino {...notificacoes} abrirReserva={abrirReserva} />
              <button className="new-button" type="button" onClick={() => irPara('espacos')}>
                <Icone nome="plus" />
                Nova reserva
              </button>
            </div>
          </header>

          <div className="page-content">{children}</div>
        </main>
      </div>

      <div className="toast-stack" aria-live="polite">
        {avisos.map((aviso) => (
          <div key={aviso.id} className={`toast toast-${aviso.tipo}`}>
            <Icone nome={aviso.tipo === 'success' ? 'checkCircle' : 'alert'} />
            <span>{aviso.texto}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export default Layout;