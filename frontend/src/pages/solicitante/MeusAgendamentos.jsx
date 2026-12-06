import { useState } from 'react';

const NOMES_STATUS = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
  CANCELLED: 'Cancelada'
};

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

function separarObservacoes(notes) {
  if (!notes) return {};

  const linhas = notes.split('\n');

  const finalidade = linhas
    .find((linha) => linha.startsWith('Finalidade:'))
    ?.replace('Finalidade:', '')
    .trim();

  const participantes = linhas
    .find((linha) => linha.startsWith('Participantes:'))
    ?.replace('Participantes:', '')
    .trim();

  if (!finalidade && !participantes) {
    return { outras: notes };
  }

  return { finalidade, participantes };
}

function MeusAgendamentos({ reservas, cancelar, carregando }) {
  const [confirmandoId, setConfirmandoId] = useState(null);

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
          const status = NOMES_STATUS[reserva.status] || reserva.status;
          const observacoes = separarObservacoes(reserva.notes);
          const podeCancelar = ['PENDING', 'APPROVED'].includes(reserva.status);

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

              {observacoes.outras && (
                <p>
                  <strong>Observações:</strong> {observacoes.outras}
                </p>
              )}

              {reserva.status === 'REJECTED' && reserva.rejection_reason && (
                <p>
                  <strong>Motivo da recusa:</strong> {reserva.rejection_reason}
                </p>
              )}

              {podeCancelar && confirmandoId !== reserva.id && (
                <button
                  className="botao-cancelar"
                  onClick={() => setConfirmandoId(reserva.id)}
                >
                  Cancelar reserva
                </button>
              )}

              {podeCancelar && confirmandoId === reserva.id && (
                <div>
                  <p>
                    <strong>Tem certeza que deseja cancelar esta reserva?</strong>
                  </p>

                  <div className="acoes-agenda">
                    <button
                      className="botao-voltar"
                      onClick={() => setConfirmandoId(null)}
                    >
                      Não
                    </button>

                    <button
                      className="botao-cancelar"
                      onClick={() => {
                        setConfirmandoId(null);
                        cancelar(reserva.id);
                      }}
                    >
                      Sim, cancelar
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}

export default MeusAgendamentos;