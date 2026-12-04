
function MeusAgendamentos({ reservas, cancelar, carregando }) {
  function formatarData(valor) {
    return new Date(valor).toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    });
  }

  function formatarHorario(valor) {
    return new Date(valor).toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function nomeStatus(status) {
    const nomes = {
      PENDING: 'Pendente',
      APPROVED: 'Aprovada',
      REJECTED: 'Rejeitada',
      CANCELLED: 'Cancelada',
      PENDENTE: 'Pendente',
      APROVADA: 'Aprovada',
      CANCELADA: 'Cancelada',
      REJEITADA: 'Rejeitada'
    };

    return nomes[status] || status;
  }

  function separarObservacoes(notes = '') {
    const linhas = notes.split('\n');

    const finalidade = linhas
      .find(linha => linha.startsWith('Finalidade:'))
      ?.replace('Finalidade:', '')
      .trim();

    const participantes = linhas
      .find(linha => linha.startsWith('Participantes:'))
      ?.replace('Participantes:', '')
      .trim();

    return { finalidade, participantes };
  }

  return (
    <main className="catalogo">
      <h1>Meus agendamentos</h1>
      <p>Acompanhe e gerencie suas reservas.</p>

      {carregando && (
        <section className="agenda-card">
          <p>Carregando seus agendamentos...</p>
        </section>
      )}

      {!carregando && reservas.length === 0 && (
        <section className="agenda-card">
          <p>Você ainda não possui agendamentos.</p>
        </section>
      )}

      <div className="lista-agendamentos">
        {reservas.map((reserva) => {
          const status = nomeStatus(reserva.status);
          const observacoes = separarObservacoes(reserva.notes);

          return (
            <section className="agendamento-card" key={reserva.id}>
              <div className="cabecalho-agendamento">
                <h2>{reserva.space_name}</h2>
                <span className={`status ${status.toLowerCase()}`}>
                  {status}
                </span>
              </div>

              <p>
                <strong>Data:</strong> {formatarData(reserva.start_datetime)}
              </p>

              <p>
                <strong>Horário:</strong>{' '}
                {formatarHorario(reserva.start_datetime)} às{' '}
                {formatarHorario(reserva.end_datetime)}
              </p>

              {observacoes.finalidade && (
                <p>
                  <strong>Finalidade:</strong> {observacoes.finalidade}
                </p>
              )}

              {observacoes.participantes && (
                <p>
                  <strong>Participantes:</strong> {observacoes.participantes}
                </p>
              )}

              {['Pendente', 'Aprovada'].includes(status) && (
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
          );
        })}
      </div>
    </main>
  );
}

export default MeusAgendamentos;
