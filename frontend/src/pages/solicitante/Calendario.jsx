import { useEffect, useState } from 'react';
import Icone from '../../components/Icone';
import { Carregando, Erro } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../services/api';
import {
  DIAS_SEMANA,
  NOMES_MESES,
  TIPOS_ESPACO,
  dataLocal,
  horaLocal
} from '../../utils/formatacao';

const DURACOES = [1, 2, 3, 4];

function paraMinutos(hora) {
  const [horas, minutos] = hora.substring(0, 5).split(':').map(Number);
  return horas * 60 + minutos;
}

function paraHora(minutos) {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}

function montarData(ano, mes, dia) {
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function diaDaSemana(dataTexto) {
  const [ano, mes, dia] = dataTexto.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

function diaSeguinte(dataTexto) {
  const [ano, mes, dia] = dataTexto.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10);
}

function Calendario({ espaco, voltar, aoContinuar }) {
  const detalhes = useApi(`/spaces/${espaco.id}`);

  const hoje = dataLocal(new Date());
  const [anoHoje, mesHoje] = hoje.split('-').map(Number);

  const [mesVisivel, setMesVisivel] = useState({ ano: anoHoje, mes: mesHoje - 1 });
  const [data, setData] = useState('');
  const [duracao, setDuracao] = useState(1);
  const [inicio, setInicio] = useState(null);
  const [ocupados, setOcupados] = useState([]);
  const [carregandoDia, setCarregandoDia] = useState(false);
  const [erroDia, setErroDia] = useState('');

  const tipo = TIPOS_ESPACO[espaco.type];
  const janelas = (detalhes.dados?.availability || []).filter((item) => item.is_external_allowed);
  const diasQueAbrem = new Set(janelas.map((item) => Number(item.day_of_week)));

  useEffect(() => {
    if (!data) return;

    let ativo = true;

    async function carregarOcupados() {
      setCarregandoDia(true);
      setErroDia('');

      const de = encodeURIComponent(`${data}T00:00:00-03:00`);
      const ate = encodeURIComponent(`${diaSeguinte(data)}T00:00:00-03:00`);

      try {
        const resposta = await api(`/spaces/${espaco.id}/schedule?from=${de}&to=${ate}`);
        if (ativo) setOcupados(resposta);
      } catch (erro) {
        if (ativo) {
          setErroDia(erro.message);
          setOcupados([]);
        }
      } finally {
        if (ativo) setCarregandoDia(false);
      }
    }

    carregarOcupados();

    return () => {
      ativo = false;
    };
  }, [data, espaco.id]);

  function mudarMes(quantidade) {
    setMesVisivel(({ ano, mes }) => {
      const novo = new Date(Date.UTC(ano, mes + quantidade, 1));
      return { ano: novo.getUTCFullYear(), mes: novo.getUTCMonth() };
    });
  }

  function escolherDia(valor) {
    setData(valor);
    setInicio(null);
  }

  function escolherDuracao(valor) {
    setDuracao(valor);
    setInicio(null);
  }

  function montarHorarios() {
    if (!data) return [];

    const agora = data === hoje ? paraMinutos(horaLocal(new Date())) : -1;
    const intervalosOcupados = ocupados.map((reserva) => ({
      inicio: paraMinutos(horaLocal(reserva.start_datetime)),
      fim: paraMinutos(horaLocal(reserva.end_datetime)) || 24 * 60
    }));

    const cruza = (de, ate) => intervalosOcupados.some((item) => de < item.fim && ate > item.inicio);

    const horarios = [];

    janelas
      .filter((janela) => Number(janela.day_of_week) === diaDaSemana(data))
      .forEach((janela) => {
        const abre = paraMinutos(janela.start_time);
        const fecha = paraMinutos(janela.end_time);

        for (let minuto = abre; minuto + 60 <= fecha; minuto += 60) {
          let situacao = 'livre';

          if (minuto <= agora) situacao = 'passado';
          else if (cruza(minuto, minuto + 60)) situacao = 'ocupado';
          else if (minuto + duracao * 60 > fecha || cruza(minuto, minuto + duracao * 60)) {
            situacao = 'curto';
          }

          horarios.push({ hora: paraHora(minuto), minuto, situacao });
        }
      });

    return horarios.sort((a, b) => a.minuto - b.minuto);
  }

  if (detalhes.carregando) return <Carregando texto="Carregando agenda do espaço..." />;
  if (detalhes.erro) return <Erro mensagem={detalhes.erro} tentarDeNovo={detalhes.recarregar} />;

  const { ano, mes } = mesVisivel;
  const primeiroDiaSemana = new Date(Date.UTC(ano, mes, 1)).getUTCDay();
  const totalDias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const estaNoMesAtual = ano === anoHoje && mes === mesHoje - 1;
  const horarios = montarHorarios();
  const fim = inicio ? paraHora(paraMinutos(inicio) + duracao * 60) : null;

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>{espaco.name}</h2>
          <p>
            {tipo?.nome} · até {espaco.capacity} pessoas
          </p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={voltar}>
          <Icone nome="chevronLeft" />
          Voltar aos espaços
        </button>
      </div>

      <section className="agenda-grid">
        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Passo 1</p>
              <h3>Escolha o dia</h3>
            </div>
          </header>

          <div className="panel-body">
            <div className="calendar-header">
              <button
                className="row-action"
                type="button"
                aria-label="Mês anterior"
                disabled={estaNoMesAtual}
                onClick={() => mudarMes(-1)}
              >
                <Icone nome="chevronLeft" />
              </button>
              <strong>
                {NOMES_MESES[mes]} {ano}
              </strong>
              <button className="row-action" type="button" aria-label="Próximo mês" onClick={() => mudarMes(1)}>
                <Icone nome="chevronRight" />
              </button>
            </div>

            <div className="calendar-grid">
              {DIAS_SEMANA.map((nome) => (
                <span key={nome} className="calendar-weekday">
                  {nome}
                </span>
              ))}

              {Array.from({ length: primeiroDiaSemana }, (_, indice) => (
                <span key={`vazio-${indice}`} />
              ))}

              {Array.from({ length: totalDias }, (_, indice) => {
                const valor = montarData(ano, mes, indice + 1);
                const fechado = valor < hoje || !diasQueAbrem.has(diaDaSemana(valor));

                const classes = ['calendar-day'];
                if (valor === hoje) classes.push('today-mark');
                if (valor === data) classes.push('selected');

                return (
                  <button
                    key={valor}
                    type="button"
                    className={classes.join(' ')}
                    disabled={fechado}
                    onClick={() => escolherDia(valor)}
                  >
                    {indice + 1}
                  </button>
                );
              })}
            </div>

            <p className="field-hint calendar-hint">
              Os dias apagados já passaram ou o espaço não abre para o público nesse dia.
            </p>
          </div>
        </article>

        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Passo 2</p>
              <h3>Escolha o horário</h3>
            </div>
          </header>

          <div className="panel-body slot-panel">
            {!data && (
              <div className="state-block">
                <Icone nome="calendar" />
                <strong>Selecione um dia no calendário</strong>
                <p>Os horários livres e ocupados aparecem aqui.</p>
              </div>
            )}

            {data && (
              <>
                <div className="field">
                  <span className="field-label">Duração</span>
                  <div className="chip-group" role="tablist" aria-label="Duração da reserva">
                    {DURACOES.map((valor) => (
                      <button
                        key={valor}
                        type="button"
                        className={`chip ${duracao === valor ? 'chip-active' : ''}`}
                        onClick={() => escolherDuracao(valor)}
                      >
                        {valor} {valor === 1 ? 'hora' : 'horas'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span className="field-label">
                    Horários em {data.split('-').reverse().join('/')}
                  </span>

                  {carregandoDia && <Carregando texto="Consultando horários..." />}

                  {erroDia && <Erro mensagem={erroDia} />}

                  {!carregandoDia && !erroDia && horarios.length === 0 && (
                    <p className="muted">O espaço não abre para o público nesse dia.</p>
                  )}

                  {!carregandoDia && !erroDia && horarios.length > 0 && (
                    <div className="slot-grid">
                      {horarios.map((item) => (
                        <button
                          key={item.hora}
                          type="button"
                          className={`slot slot-${item.situacao} ${inicio === item.hora ? 'selected' : ''}`}
                          disabled={item.situacao !== 'livre'}
                          title={
                            item.situacao === 'ocupado'
                              ? 'Horário já reservado'
                              : item.situacao === 'curto'
                                ? 'Não cabe a duração escolhida'
                                : undefined
                          }
                          onClick={() => setInicio(item.hora)}
                        >
                          {item.hora}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="slot-legend">
                  <span><i className="legend-free" /> Livre</span>
                  <span><i className="legend-busy" /> Ocupado</span>
                  <span><i className="legend-off" /> Indisponível</span>
                </div>
              </>
            )}
          </div>

          <footer className="slot-footer">
            <div>
              <span className="field-label">Sua escolha</span>
              <strong>
                {inicio
                  ? `${data.split('-').reverse().join('/')} · ${inicio} às ${fim}`
                  : 'Nenhum horário selecionado'}
              </strong>
            </div>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!inicio}
              onClick={() => aoContinuar({ data, inicio, fim, duracao })}
            >
              Continuar
              <Icone nome="arrowRight" />
            </button>
          </footer>
        </article>
      </section>
    </>
  );
}

export default Calendario;