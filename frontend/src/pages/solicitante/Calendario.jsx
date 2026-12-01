import { useState } from 'react';

function Calendario({ espaco, aoSelecionar, voltar }) {
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');

  const hoje = new Date();
  const dataMinima = new Date(
    hoje.getTime() - hoje.getTimezoneOffset() * 60000
  ).toISOString().split('T')[0];

  const horarios = [
    '08:00', '09:00', '10:00', '11:00',
    '13:00', '14:00', '15:00', '16:00',
    '17:00', '18:00'
  ];

  return (
    <main className="catalogo">
      <h1>Agenda de disponibilidade</h1>
      <p>Selecione uma data e um horário.</p>

      <section className="agenda-card">
        <h2>{espaco.nome}</h2>
        <p>Capacidade: {espaco.capacidade} pessoas</p>

        <label htmlFor="data">Data da reserva</label>

        <input
          id="data"
          type="date"
          min={dataMinima}
          value={data}
          onChange={(e) => {
            setData(e.target.value);
            setHorario('');
          }}
        />

        {data && (
          <>
            <h3>Horários disponíveis</h3>

            <div className="lista-horarios">
              {horarios.map((hora) => (
                <button
                  key={hora}
                  className={
                    horario === hora
                      ? 'horario selecionado'
                      : 'horario'
                  }
                  onClick={() => setHorario(hora)}
                >
                  {hora}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="acoes-agenda">
          <button
            className="botao-voltar"
            onClick={voltar}
          >
            Voltar
          </button>

          <button
            className="botao-principal"
            disabled={!data || !horario}
            onClick={() => aoSelecionar(data, horario)}
          >
            Continuar
          </button>
        </div>
      </section>
    </main>
  );
}

export default Calendario;