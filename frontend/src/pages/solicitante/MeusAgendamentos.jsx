function MeusAgendamentos({ reservas, cancelar }) {
  return (
    <main className="catalogo">
      <h1>Meus agendamentos</h1>
      <p>Acompanhe e gerencie suas reservas.</p>

      {reservas.length === 0 && (
        <section className="agenda-card">
          <p>Você ainda não possui agendamentos.</p>
        </section>
      )}

      <div className="lista-agendamentos">
        {reservas.map((reserva) => (
          <section
            className="agendamento-card"
            key={reserva.id}
          >
            <div className="cabecalho-agendamento">
              <h2>{reserva.espaco}</h2>

              <span className={`status ${reserva.status.toLowerCase()}`}>
                {reserva.status}
              </span>
            </div>

            <p>
              <strong>Data:</strong>{' '}
              {reserva.data.split('-').reverse().join('/')}
            </p>

            <p>
              <strong>Horário:</strong> {reserva.horario}
            </p>

            <p>
              <strong>Participantes:</strong> {reserva.participantes}
            </p>

            <p>
              <strong>Finalidade:</strong> {reserva.finalidade}
            </p>

            {['Pendente', 'Aprovada'].includes(reserva.status) && (
              <button
                className="botao-cancelar"
                onClick={() => {
                  if (window.confirm('Deseja cancelar esta reserva?')) {
                    cancelar(reserva.id);
                  }
                }}
              >
                Cancelar reserva
              </button>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}

export default MeusAgendamentos;