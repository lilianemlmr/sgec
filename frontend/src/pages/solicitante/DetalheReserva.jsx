import { useState } from 'react';
import Icone from '../../components/Icone';
import { Alerta, Carregando, Erro, Modal, StatusReserva } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../services/api';
import {
  NOMES_STATUS,
  TIPOS_ESPACO,
  formatarData,
  formatarHora,
  separarObservacoes
} from '../../utils/formatacao';

const ICONES_HISTORICO = {
  PENDING: 'clock',
  APPROVED: 'checkCircle',
  REJECTED: 'xCircle',
  CANCELLED: 'xCircle'
};

const TEXTOS_HISTORICO = {
  PENDING: 'Reserva solicitada',
  APPROVED: 'Reserva aprovada',
  REJECTED: 'Reserva recusada',
  CANCELLED: 'Reserva cancelada'
};

function DetalheReserva({ reservaId, voltar, mostrarAviso }) {
  const reservas = useApi('/bookings/me');
  const historico = useApi(`/bookings/${reservaId}/history`);

  const [confirmando, setConfirmando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [erroCancelamento, setErroCancelamento] = useState('');

  if (reservas.carregando) return <Carregando texto="Carregando reserva..." />;
  if (reservas.erro) return <Erro mensagem={reservas.erro} tentarDeNovo={reservas.recarregar} />;

  const reserva = (reservas.dados || []).find((item) => item.id === reservaId);

  if (!reserva) {
    return <Erro mensagem="Reserva não encontrada." tentarDeNovo={voltar} />;
  }

  const observacoes = separarObservacoes(reserva.notes);
  const tipo = TIPOS_ESPACO[reserva.space_type];
  const podeCancelar =
    ['PENDING', 'APPROVED'].includes(reserva.status) && new Date(reserva.start_datetime) > new Date();

  async function cancelar() {
    setCancelando(true);
    setErroCancelamento('');

    try {
      await api(`/bookings/${reserva.id}/cancel`, { method: 'PATCH' });
      setConfirmando(false);
      mostrarAviso('Reserva cancelada.');
      reservas.recarregar();
      historico.recarregar();
    } catch (erro) {
      setErroCancelamento(erro.message);
    } finally {
      setCancelando(false);
    }
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>{reserva.space_name}</h2>
          <p>
            {formatarData(reserva.start_datetime)} · {formatarHora(reserva.start_datetime)} às{' '}
            {formatarHora(reserva.end_datetime)}
          </p>
        </div>
        <div className="toolbar">
          <button className="btn btn-secondary" type="button" onClick={voltar}>
            <Icone nome="chevronLeft" />
            Voltar
          </button>
          {podeCancelar && (
            <button className="btn btn-danger-ghost" type="button" onClick={() => setConfirmando(true)}>
              <Icone nome="xCircle" />
              Cancelar reserva
            </button>
          )}
        </div>
      </div>

      {reserva.status === 'REJECTED' && reserva.rejection_reason && (
        <Alerta tipo="error">
          <strong>Motivo da recusa:</strong> {reserva.rejection_reason}
        </Alerta>
      )}

      {reserva.status === 'PENDING' && (
        <Alerta tipo="warn">Sua solicitação está em análise pela equipe de gestão dos espaços.</Alerta>
      )}

      <section className="dashboard-grid">
        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Reserva nº {reserva.id}</p>
              <h3>Informações</h3>
            </div>
            <StatusReserva status={reserva.status} />
          </header>

          <div className="panel-body">
            <dl className="detail-list">
              <dt>Espaço</dt>
              <dd>
                {reserva.space_name} {tipo && <span className="muted">({tipo.nome})</span>}
              </dd>

              <dt>Data</dt>
              <dd>{formatarData(reserva.start_datetime)}</dd>

              <dt>Horário</dt>
              <dd>
                {formatarHora(reserva.start_datetime)} às {formatarHora(reserva.end_datetime)}
              </dd>

              {observacoes.participantes && (
                <>
                  <dt>Participantes</dt>
                  <dd>{observacoes.participantes}</dd>
                </>
              )}

              {observacoes.finalidade && (
                <>
                  <dt>Finalidade</dt>
                  <dd>{observacoes.finalidade}</dd>
                </>
              )}

              {reserva.equipamentos?.length > 0 && (
                <>
                  <dt>Equipamentos</dt>
                  <dd>
                    {reserva.equipamentos.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                  </dd>
                </>
              )}

              {observacoes.outras && (
                <>
                  <dt>Observações</dt>
                  <dd>{observacoes.outras}</dd>
                </>
              )}

              <dt>Solicitada em</dt>
              <dd>
                {formatarData(reserva.created_at)} às {formatarHora(reserva.created_at)}
              </dd>
            </dl>
          </div>
        </article>

        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Acompanhamento</p>
              <h3>Histórico</h3>
            </div>
            <Icone nome="history" className="panel-header-icon" />
          </header>

          <div className="panel-body">
            {historico.carregando && <Carregando texto="Carregando histórico..." />}

            {historico.erro && <Erro mensagem={historico.erro} />}

            {!historico.carregando && !historico.erro && (
              <ol className="timeline">
                {(historico.dados || []).map((evento, indice) => (
                  <li key={indice} className={`timeline-item ${evento.new_status.toLowerCase()}`}>
                    <span className="timeline-icon">
                      <Icone nome={ICONES_HISTORICO[evento.new_status] || 'info'} />
                    </span>
                    <div>
                      <strong>{TEXTOS_HISTORICO[evento.new_status] || NOMES_STATUS[evento.new_status]}</strong>
                      <span>
                        {evento.changed_by ? `por ${evento.changed_by} · ` : ''}
                        {formatarData(evento.changed_at)} às {formatarHora(evento.changed_at)}
                      </span>
                      {evento.reason && <p>{evento.reason}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </article>
      </section>

      {confirmando && (
        <Modal
          titulo="Cancelar reserva?"
          descricao={`${reserva.space_name} · ${formatarData(reserva.start_datetime)}, ${formatarHora(reserva.start_datetime)}`}
          fechar={() => setConfirmando(false)}
          rodape={
            <>
              <button className="btn btn-secondary" type="button" onClick={() => setConfirmando(false)}>
                Manter reserva
              </button>
              <button className="btn btn-danger" type="button" disabled={cancelando} onClick={cancelar}>
                {cancelando ? 'Cancelando...' : 'Sim, cancelar'}
              </button>
            </>
          }
        >
          {erroCancelamento && <Alerta tipo="error">{erroCancelamento}</Alerta>}
          <p className="muted">O horário fica livre para outras pessoas. Essa ação não pode ser desfeita.</p>
        </Modal>
      )}
    </>
  );
}

export default DetalheReserva;