import { useState } from 'react';

function Reserva({ espaco, data, horario, voltar, confirmar }) {
  const [finalidade, setFinalidade] = useState('');
  const [participantes, setParticipantes] = useState(1);

  function reservar(evento) {
    evento.preventDefault();

    confirmar({
      espaco: espaco.nome,
      data,
      horario,
      finalidade,
      participantes: Number(participantes),
      status: 'Pendente'
    });
  }

  return (
    <main className="catalogo">
      <h1>Solicitar reserva</h1>
      <p>Confira os dados e finalize sua solicitação.</p>

      <section className="agenda-card">
        <h2>{espaco.nome}</h2>

        <p>Data: {data.split('-').reverse().join('/')}</p>
        <p>Horário: {horario}</p>
        <p>Capacidade: {espaco.capacidade} pessoas</p>

        <form onSubmit={reservar}>
          <label htmlFor="participantes">
            Número de participantes
          </label>

          <input
            id="participantes"
            type="number"
            min="1"
            max={espaco.capacidade}
            value={participantes}
            onChange={(e) => setParticipantes(e.target.value)}
            required
          />

          <label htmlFor="finalidade">
            Finalidade da reserva
          </label>

          <textarea
            id="finalidade"
            placeholder="Descreva o motivo da reserva"
            value={finalidade}
            onChange={(e) => setFinalidade(e.target.value)}
            required
          />

          <div className="acoes-agenda">
            <button
              type="button"
              className="botao-voltar"
              onClick={voltar}
            >
              Voltar
            </button>

            <button
              type="submit"
              className="botao-principal"
            >
              Confirmar reserva
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

export default Reserva;