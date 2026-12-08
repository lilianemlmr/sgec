import { useState } from 'react';
import Icone from '../../components/Icone';
import { Alerta } from '../../components/ui';
import { api } from '../../services/api';
import { TIPOS_ESPACO } from '../../utils/formatacao';

function Reserva({ espaco, escolha, voltar, aoConcluir }) {
  const [participantes, setParticipantes] = useState(1);
  const [equipamentos, setEquipamentos] = useState({});
  const [finalidade, setFinalidade] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const tipo = TIPOS_ESPACO[espaco.type];
  const quantidade = Number(participantes);
  const participantesInvalido = !quantidade || quantidade < 1 || quantidade > espaco.capacity;
  const disponiveis = espaco.equipamentos ?? [];
  const pedidos = disponiveis
    .map((item) => ({ equipment_id: item.id, quantity: Number(equipamentos[item.id] || 0), maximo: item.quantity }))
    .filter((item) => item.quantity > 0);
  const equipamentosInvalido = pedidos.some((item) => item.quantity > item.maximo || !Number.isInteger(item.quantity));

  function alterarEquipamento(id, valor) {
    setEquipamentos((atual) => ({ ...atual, [id]: valor }));
  }

  async function confirmar(evento) {
    evento.preventDefault();
    setEnviando(true);
    setErro('');

    try {
      await api('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          space_id: espaco.id,
          start_datetime: `${escolha.data}T${escolha.inicio}:00-03:00`,
          end_datetime: `${escolha.data}T${escolha.fim}:00-03:00`,
          notes: `Finalidade: ${finalidade.trim()}\nParticipantes: ${quantidade}`,
          equipment: pedidos.map(({ equipment_id, quantity }) => ({ equipment_id, quantity }))
        })
      });

      aoConcluir();
    } catch (erro) {
      setErro(erro.message);
      setEnviando(false);
    }
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Confirme sua solicitação</h2>
          <p>Revise os dados e conte para a equipe como o espaço será usado.</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={voltar}>
          <Icone nome="chevronLeft" />
          Trocar horário
        </button>
      </div>

      <form className="panel booking-form" onSubmit={confirmar}>
        <header className="panel-header">
          <div>
            <p className="panel-kicker">{tipo?.nome}</p>
            <h3>{espaco.name}</h3>
          </div>
        </header>

        <div className="panel-body booking-form-body">
          <div className="summary-grid">
            <div className="summary-item">
              <Icone nome="calendar" />
              <div>
                <span>Data</span>
                <strong>{escolha.data.split('-').reverse().join('/')}</strong>
              </div>
            </div>
            <div className="summary-item">
              <Icone nome="clock" />
              <div>
                <span>Horário</span>
                <strong>
                  {escolha.inicio} às {escolha.fim}
                </strong>
              </div>
            </div>
            <div className="summary-item">
              <Icone nome="users" />
              <div>
                <span>Capacidade</span>
                <strong>{espaco.capacity} pessoas</strong>
              </div>
            </div>
          </div>

          {erro && <Alerta tipo="error">{erro}</Alerta>}

          <div className="form-grid">
            <label className="field">
              <span className="field-label">Número de participantes</span>
              <input
                className="input"
                type="number"
                min="1"
                max={espaco.capacity}
                value={participantes}
                onChange={(e) => setParticipantes(e.target.value)}
                required
              />
              <span className="field-hint">Máximo de {espaco.capacity} pessoas.</span>
            </label>

            <label className="field field-full">
              <span className="field-label">Finalidade da reserva</span>
              <textarea
                className="textarea"
                placeholder="Ex.: reunião com clientes, aula prática, prototipagem..."
                value={finalidade}
                onChange={(e) => setFinalidade(e.target.value)}
                required
              />
            </label>
          </div>

          {disponiveis.length > 0 && (
            <div className="form-grid">
              <p className="field-label field-full">Equipamentos (opcional)</p>
              {disponiveis.map((item) => (
                <label className="field" key={item.id}>
                  <span className="field-label">{item.name}</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max={item.quantity}
                    value={equipamentos[item.id] ?? 0}
                    onChange={(e) => alterarEquipamento(item.id, e.target.value)}
                  />
                  <span className="field-hint">Disponível: {item.quantity}</span>
                </label>
              ))}
            </div>
          )}

          {espaco.terms_of_use && (
            <Alerta tipo="info">
              <strong>Termos de uso:</strong> {espaco.terms_of_use}
            </Alerta>
          )}

          <Alerta tipo="warn">
            A reserva fica pendente até a aprovação da equipe de gestão. Você acompanha o status em
            Meus agendamentos.
          </Alerta>
        </div>

        <footer className="modal-footer">
          <button className="btn btn-secondary" type="button" onClick={voltar}>
            Voltar
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            disabled={enviando || participantesInvalido || equipamentosInvalido || !finalidade.trim()}
          >
            {enviando ? 'Enviando...' : 'Confirmar reserva'}
          </button>
        </footer>
      </form>
    </>
  );
}

export default Reserva;