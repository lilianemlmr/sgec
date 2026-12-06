import { useState } from 'react';
import Icone from '../../components/Icone';
import { Carregando, Erro, StatusReserva, Vazio } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { TIPOS_ESPACO, formatarData, formatarHora } from '../../utils/formatacao';

function MeusAgendamentos({ abrirDetalhe }) {
  const reservas = useApi('/bookings/me');
  const [filtro, setFiltro] = useState('PROXIMAS');

  const agora = new Date();
  const lista = reservas.dados || [];

  const ativa = (reserva) =>
    ['PENDING', 'APPROVED'].includes(reserva.status) && new Date(reserva.end_datetime) > agora;

  const FILTROS = [
    { valor: 'PROXIMAS', nome: 'Próximas', regra: ativa },
    { valor: 'PENDING', nome: 'Pendentes', regra: (r) => ativa(r) && r.status === 'PENDING' },
    { valor: 'ENCERRADAS', nome: 'Encerradas', regra: (r) => !ativa(r) },
    { valor: 'TODAS', nome: 'Todas', regra: () => true }
  ];

  const filtroAtual = FILTROS.find((item) => item.valor === filtro);
  const visiveis = lista.filter(filtroAtual.regra);

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Suas reservas</h2>
          <p>Acompanhe o status de cada pedido e veja o histórico de aprovação.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="chip-group" role="tablist" aria-label="Filtrar reservas">
          {FILTROS.map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              className={`chip ${filtro === opcao.valor ? 'chip-active' : ''}`}
              onClick={() => setFiltro(opcao.valor)}
            >
              {opcao.nome}
              <span className="chip-count">{lista.filter(opcao.regra).length}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="panel">
        {reservas.carregando && <Carregando texto="Carregando suas reservas..." />}

        {reservas.erro && <Erro mensagem={reservas.erro} tentarDeNovo={reservas.recarregar} />}

        {!reservas.carregando && !reservas.erro && visiveis.length === 0 && (
          <Vazio icone="bookings" titulo="Nenhuma reserva aqui" descricao="Troque o filtro ou faça uma nova reserva." />
        )}

        {!reservas.carregando && !reservas.erro && visiveis.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Espaço</th>
                  <th>Data</th>
                  <th>Horário</th>
                  <th>Status</th>
                  <th className="actions" aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {visiveis.map((reserva) => (
                  <tr key={reserva.id} className={`linha-${reserva.status.toLowerCase()}`}>
                    <td>
                      <span className="cell-main">{reserva.space_name}</span>
                      <span className="cell-sub">{TIPOS_ESPACO[reserva.space_type]?.nome}</span>
                    </td>
                    <td>{formatarData(reserva.start_datetime)}</td>
                    <td>
                      {formatarHora(reserva.start_datetime)} às {formatarHora(reserva.end_datetime)}
                    </td>
                    <td>
                      <StatusReserva status={reserva.status} />
                    </td>
                    <td className="actions">
                      <button className="btn btn-secondary btn-sm" type="button" onClick={() => abrirDetalhe(reserva.id)}>
                        Detalhes
                        <Icone nome="chevronRight" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default MeusAgendamentos;