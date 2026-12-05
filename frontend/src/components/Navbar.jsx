
function Navbar({ navegar, sair, usuario }) {
  return (
    <header className="navbar-solicitante">
      <h2>SGEC</h2>

      <nav>
        <button onClick={() => navegar('catalogo')}>
          Espaços
        </button>

        <button onClick={() => navegar('agendamentos')}>
          Meus agendamentos
        </button>

        {usuario?.role === 'ADMIN' && (
          <>
            <button onClick={() => navegar('admin')}>
              Gerenciar reservas
            </button>

            <button onClick={() => navegar('relatorios')}>
              Relatórios
            </button>
          </>
        )}

        <button onClick={sair}>
          Sair
        </button>
      </nav>
    </header>
  );
}

export default Navbar;
