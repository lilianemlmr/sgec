function Catalogo({ aoReservar }) {
  const espacos = [
    {
      id: 1,
      nome: 'Sala de reuniões',
      descricao: 'Espaço para reuniões e apresentações.',
      capacidade: 10,
      disponivel: true
    },
    {
      id: 2,
      nome: 'Laboratório de informática',
      descricao: 'Laboratório equipado com computadores.',
      capacidade: 30,
      disponivel: true
    },
    {
      id: 3,
      nome: 'Espaço de coworking',
      descricao: 'Ambiente compartilhado para trabalho e estudos.',
      capacidade: 20,
      disponivel: true
    },
    {
      id: 4,
      nome: 'Auditório',
      descricao: 'Espaço para palestras e eventos.',
      capacidade: 100,
      disponivel: false
    }
  ];

  return (
    <main className="catalogo">
      <h1>Catálogo de espaços</h1>
      <p>Escolha o espaço que deseja reservar.</p>

      <div className="lista-espacos">
        {espacos.map((espaco) => (
          <article className="espaco-card" key={espaco.id}>
            <span className={espaco.disponivel
              ? 'disponivel'
              : 'indisponivel'}>
              {espaco.disponivel
                ? 'Disponível'
                : 'Indisponível'}
            </span>

            <h2>{espaco.nome}</h2>
            <p>{espaco.descricao}</p>

            <p>
              Capacidade: {espaco.capacidade} pessoas
            </p>

            <button
              disabled={!espaco.disponivel}
              onClick={() => aoReservar(espaco)}
            >
              Reservar espaço
            </button>
          </article>
        ))}
      </div>
    </main>
  );
}

export default Catalogo;