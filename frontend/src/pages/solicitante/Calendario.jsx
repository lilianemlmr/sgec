import { useEffect, useState } from 'react';
import { api } from '../../services/api';

function paraMinutos(hora) {
  const [horas, minutos] = hora.substring(0, 5).split(':').map(Number);
  return horas * 60 + minutos;
}

function horarioLocal(valor) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(valor));
}

function dataLocal(valor) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo'
  }).format(new Date(valor));
}

function diaSeguinte(dataTexto) {
  const [ano, mes, dia] = dataTexto.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10);
}

function Calendario({ espaco, aoSelecionar, voltar }) {
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [disponibilidades, setDisponibilidades] = useState([]);
  const [ocupados, setOcupados] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const hoje = dataLocal(new Date());

  useEffect(() => {
    async function carregarDisponibilidade() {
      try {
        const resposta = await api(`/spaces/${espaco.id}`);
        setDisponibilidades(resposta.availability || []);
      } catch (erro) {
        setErro(erro.message || 'Não foi possível carregar os horários.');
      }
    }

    if (espaco?.id) {
      carregarDisponibilidade();
    }
  }, [espaco?.id]);

  useEffect(() => {
    async function carregarOcupados() {
      if (!data || !espaco?.id) return;

      setCarregando(true);
      setErro('');
      setHorario('');

      const inicioDoDia = encodeURIComponent(`${data}T00:00:00-03:00`);
      const fimDoDia = encodeURIComponent(`${diaSeguinte(data)}T00:00:00-03:00`);

      try {
        const resposta = await api(
          `/spaces/${espaco.id}/schedule?from=${inicioDoDia}&to=${fimDoDia}`
        );
        setOcupados(resposta);
      } catch (erro) {
        setErro(erro.message || 'Não foi possível consultar a agenda.');
        setOcupados([]);
      } finally {
        setCarregando(false);
      }
    }

    carregarOcupados();
  }, [data, espaco?.id]);

  function gerarHorarios() {
    if (!data) return [];

    const diaSemana = new Date(`${data}T12:00:00`).getDay();
    const agora = data === hoje ? paraMinutos(horarioLocal(new Date())) : -1;

    const janelas = disponibilidades.filter(
      (item) => Number(item.day_of_week) === diaSemana && item.is_external_allowed
    );

    const horariosGerados = [];

    janelas.forEach((janela) => {
      const inicio = paraMinutos(janela.start_time);
      const fim = paraMinutos(janela.end_time);

      for (let minuto = inicio; minuto + 60 <= fim; minuto += 60) {
        if (minuto <= agora) continue;

        const ocupado = ocupados.some((reserva) => {
          const inicioOcupado = paraMinutos(horarioLocal(reserva.start_datetime));
          const fimOcupado = paraMinutos(horarioLocal(reserva.end_datetime));
          return minuto < fimOcupado && minuto + 60 > inicioOcupado;
        });

        if (!ocupado) {
          const hora = `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`;
          horariosGerados.push(hora);
        }
      }
    });

    return [...new Set(horariosGerados)].sort();
  }

  const horarios = gerarHorarios();

  return (
    <main className="catalogo">
      <h1>Agenda de disponibilidade</h1>
      <p>Selecione uma data e um horário.</p>

      <section className="agenda-card">
        <h2>{espaco.name}</h2>
        <p>Capacidade: {espaco.capacity} pessoas</p>

        <label htmlFor="data">Data da reserva</label>

        <input
          id="data"
          type="date"
          min={hoje}
          value={data}
          onChange={(e) => {
            setData(e.target.value);
            setHorario('');
          }}
        />

        {data && (
          <>
            <h3>Horários disponíveis</h3>

            {carregando && <p>Consultando horários...</p>}

            {erro && <p>{erro}</p>}

            {!carregando && !erro && (
              <div className="lista-horarios">
                {horarios.length > 0 ? (
                  horarios.map((hora) => (
                    <button
                      key={hora}
                      className={horario === hora ? 'horario selecionado' : 'horario'}
                      onClick={() => setHorario(hora)}
                    >
                      {hora}
                    </button>
                  ))
                ) : (
                  <p>Não há horários disponíveis nesta data.</p>
                )}
              </div>
            )}
          </>
        )}

        <div className="acoes-agenda">
          <button className="botao-voltar" onClick={voltar}>
            Voltar
          </button>

          <button
            className="botao-principal"
            disabled={!data || !horario || carregando || !!erro}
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