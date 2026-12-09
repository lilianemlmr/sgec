import Icone from '../../components/Icone';
import { Carregando, Erro, StatusReserva, Vazio } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import {
  TIPOS_ESPACO,
  formatarDataCurta,
  formatarHora
} from '../../utils/formatacao';

function Inicio({ navegar, abrirDetalhe }) {
  const reservas = useApi('/bookings/me');

  const agora = new Date();
  const lista = reservas.dados || [];

  const proximas = lista
    .filter((reserva) => ['PENDING', 'APPROVED'].includes(reserva.status))
    .filter((reserva) => new Date(reserva.end_datetime) > agora)
    .sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime));

  const pendentes = proximas.filter((reserva) => reserva.status === 'PENDING');
  const aprovadas = proximas.filter((reserva) => reserva.status === 'APPROVED');
  const proximaAprovada = aprovadas[0];
  const proxima = proximas[0];

  return (
    <>
      <section className="metrics-grid" aria-label="Resumo das suas reservas">
        <article className="metric-card">
          <div className="metric-icon orange">
            <Icone nome="clock" />
          </div>
          <div className="metric-copy">
            <span>Aguardando aprovação</span>
            <strong>{reservas.carregando ? '–' : pendentes.length}</strong>
          </div>
          <p className="metric-detail orange">
            {pendentes.length === 1 ? '1 pedido em análise' : `${pendentes.length} pedidos em análise`}
          </p>
        </article>

        <article className="metric-card">
          <div className="metric-icon green">
            <Icone nome="checkCircle" />
          </div>
          <div className="metric-copy">
            <span>Reservas confirmadas</span>
            <strong>{reservas.carregando ? '–' : aprovadas.length}</strong>
          </div>
          <p className="metric-detail green">
            {proximaAprovada
              ? `Próxima: ${formatarDataCurta(proximaAprovada.start_datetime)}, ${formatarHora(proximaAprovada.start_datetime)}`
              : 'Nenhuma reserva confirmada'}
          </p>
        </article>

        <article className="metric-card">
          <div className="metric-icon blue">
            <Icone nome="calendar" />
          </div>
          <div className="metric-copy">
            <span>Próxima reserva</span>
            <strong className="metric-data">
              {reservas.carregando
                ? '–'
                : proxima
                  ? `${formatarDataCurta(proxima.start_datetime)}, ${formatarHora(proxima.start_datetime)}`
                  : 'Nenhuma marcada'}
            </strong>
          </div>
          <p className="metric-detail">
            {proxima
              ? `${proxima.space_name} · ${proxima.status === 'PENDING' ? 'aguardando aprovação' : 'confirmada'}`
              : 'Escolha um espaço para reservar'}
          </p>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Agenda</p>
              <h3>Suas próximas reservas</h3>
            </div>
            <button className="text-button" type="button" onClick={() => navegar('agendamentos')}>
              Ver todas
            </button>
          </header>

          {reservas.carregando && <Carregando texto="Carregando suas reservas..." />}

          {reservas.erro && <Erro mensagem={reservas.erro} tentarDeNovo={reservas.recarregar} />}

          {!reservas.carregando && !reservas.erro && proximas.length === 0 && (
            <Vazio
              icone="calendar"
              titulo="Nenhuma reserva marcada"
              descricao="Escolha um espaço e solicite seu primeiro horário."
              acao={
                <button className="btn btn-primary btn-sm" type="button" onClick={() => navegar('espacos')}>
                  Ver espaços
                </button>
              }
            />
          )}

          {!reservas.carregando && proximas.length > 0 && (
            <div className="reservation-list">
              {proximas.slice(0, 5).map((reserva) => {
                const tipo = TIPOS_ESPACO[reserva.space_type];

                return (
                  <div className="reservation-row" key={reserva.id}>
                    <div className="reservation-person">
                      <div className={`small-avatar space-avatar ${tipo?.cor || 'blue'}`}>
                        <Icone nome={tipo?.icone || 'building'} />
                      </div>
                      <div>
                        <strong>{reserva.space_name}</strong>
                        <span>{tipo?.nome}</span>
                      </div>
                    </div>
                    <time>
                      {formatarDataCurta(reserva.start_datetime)}, {formatarHora(reserva.start_datetime)}
                    </time>
                    <StatusReserva status={reserva.status} />
                    <button
                      className="row-action"
                      type="button"
                      aria-label="Ver detalhes"
                      onClick={() => abrirDetalhe(reserva.id)}
                    >
                      <Icone nome="chevronRight" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="panel approval-panel">
          <div className="approval-symbol">
            <Icone nome="calendar" />
          </div>
          <p className="panel-kicker">Nova reserva</p>
          <h3>Precisa de um espaço?</h3>
          <p className="approval-description">
            Veja os laboratórios, salas de reunião e estações de coworking disponíveis e
            escolha o melhor horário.
          </p>
          <button className="approval-link" type="button" onClick={() => navegar('espacos')}>
            Ver espaços
            <Icone nome="arrowRight" />
          </button>
        </article>
      </section>
    </>
  );
}

export default Inicio;