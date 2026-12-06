function Navbar({ navegar, sair }) {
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

        <button onClick={sair}>
          Sair
        </button>
      </nav>
    </header>
  );
}

export default Navbar;