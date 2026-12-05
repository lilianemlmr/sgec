
import { useState } from 'react';
import { api } from '../../services/api';

function Relatorios() {
  const hoje = new Date();

  const dataHoje = `${hoje.getFullYear()}-${String(
    hoje.getMonth() + 1
  ).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;

  const inicioMes = `${hoje.getFullYear()}-${String(
    hoje.getMonth() + 1
  ).padStart(2, '0')}-01`;

  const [inicio, setInicio] = useState(inicioMes);
  const [fim, setFim] = useState(dataHoje);
  const [relatorios, setRelatorios] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  function corrigirAcentuacao(texto) {
    if (typeof texto !== 'string' || !/[ÃÂ]/.test(texto)) {
      return texto;
    }

    try {
      return decodeURIComponent(escape(texto));
    } catch {
      return texto;
    }
  }

  async function carregarRelatorios() {
    if (!inicio || !fim || inicio >= fim) {
      setErro('Informe um período válido. A data final deve ser posterior à inicial.');
      return;
    }

    setCarregando(true);
    setErro('');

    try {
      const dados = await api(`/reports?start=${inicio}&end=${fim}`);
      setRelatorios(dados);
    } catch (error) {
      setErro(error.message || 'Não foi possível carregar os relatórios.');
    } finally {
      setCarregando(false);
    }
  }

  function numero(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', {
      maximumFractionDigits: 2
    });
  }

  function percentual(valor) {
    return valor == null
      ? 'Sem disponibilidade'
      : `${(Number(valor) * 100).toLocaleString('pt-BR', {
          maximumFractionDigits: 1
        })}%`;
  }

  function formatarMes(valor) {
    if (!valor) return '-';
    const [ano, mes] = String(valor).slice(0, 10).split('-');
    return `${mes}/${ano}`;
  }

  function nomeDia(valor) {
    return [
      'Domingo',
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado'
    ][Number(valor)] ?? '-';
  }

  const ocupacao = relatorios?.occupancy || [];
  const uso = relatorios?.usage || [];
  const picos = relatorios?.peakHours || [];
  const solicitantes = relatorios?.requesters || [];

  const totalDisponivel = ocupacao.reduce(
    (soma, item) => soma + Number(item.horas_disponiveis || 0), 0
  );

  const totalReservado = ocupacao.reduce(
    (soma, item) => soma + Number(item.horas_reservadas || 0), 0
  );

  const taxaGeral = totalDisponivel > 0
    ? (totalReservado / totalDisponivel) * 100
    : null;

  const totalReservas = solicitantes.reduce(
    (soma, item) => soma + Number(item.total_reservas || 0), 0
  );

  const totalHorasUso = uso.reduce(
    (soma, item) => soma + Number(item.horas_uso || 0), 0
  );

  const maiorUso = Math.max(
    ...uso.map(item => Number(item.horas_uso || 0)),
    1
  );

  const maiorPico = Math.max(
    ...picos.map(item => Number(item.reservas || 0)),
    1
  );

  return (
    <main className="container dashboard-relatorios">
      <div className="relatorios-cabecalho">
        <div>
          <span className="relatorios-identificador">PAINEL ADMINISTRATIVO</span>
          <h1>Relatórios e indicadores</h1>
          <p>Acompanhe a utilização e o desempenho dos espaços compartilhados.</p>
        </div>
        <div className="relatorios-icone">▥</div>
      </div>

      <section className="relatorios-filtros">
        <div className="filtro-titulo">
          <div>
            <h3>Período de consulta</h3>
            <p>Selecione o intervalo para calcular a taxa de ocupação.</p>
          </div>
        </div>

        <div className="filtros-campos">
          <label>
            Data inicial
            <input
              type="date"
              value={inicio}
              onChange={e => setInicio(e.target.value)}
            />
          </label>

          <label>
            Data final
            <input
              type="date"
              value={fim}
              onChange={e => setFim(e.target.value)}
            />
          </label>

          <button
            className="botao-gerar-relatorio"
            onClick={carregarRelatorios}
            disabled={carregando}
          >
            {carregando ? 'Consultando...' : '↻ Gerar relatórios'}
          </button>
        </div>

        <small>A data final não é incluída no cálculo da taxa de ocupação.</small>
      </section>

      {erro && <div className="relatorios-erro">{erro}</div>}

      {!relatorios && !carregando && (
        <div className="relatorios-vazio">
          <div className="relatorios-vazio-icone">▤</div>
          <h3>Nenhum relatório gerado</h3>
          <p>Selecione o período e clique em "Gerar relatórios" para visualizar os indicadores.</p>
        </div>
      )}

      {carregando && (
        <div className="relatorios-carregando">Carregando indicadores...</div>
      )}

      {relatorios && !carregando && (
        <>
          <div className="relatorios-resumo">
            <article className="indicador-card">
              <div className="indicador-topo">
                <span>Taxa geral de ocupação</span>
                <span className="indicador-icone azul">%</span>
              </div>
              <strong>{taxaGeral == null ? '—' : `${numero(taxaGeral)}%`}</strong>
              <small>Período selecionado</small>
            </article>

            <article className="indicador-card">
              <div className="indicador-topo">
                <span>Horas reservadas</span>
                <span className="indicador-icone verde">◷</span>
              </div>
              <strong>{numero(totalReservado)} h</strong>
              <small>Reservas aprovadas no período</small>
            </article>

            <article className="indicador-card">
              <div className="indicador-topo">
                <span>Total de reservas</span>
                <span className="indicador-icone roxo">▤</span>
              </div>
              <strong>{numero(totalReservas)}</strong>
              <small>Histórico de todos os solicitantes</small>
            </article>

            <article className="indicador-card">
              <div className="indicador-topo">
                <span>Horas de utilização</span>
                <span className="indicador-icone laranja">◴</span>
              </div>
              <strong>{numero(totalHorasUso)} h</strong>
              <small>Histórico das reservas aprovadas</small>
            </article>
          </div>

          <section className="relatorios-bloco">
            <div className="bloco-cabecalho">
              <div>
                <h2>Taxa de ocupação por espaço</h2>
                <p>Comparativo de horas reservadas e disponíveis no período.</p>
              </div>
              <span className="bloco-etiqueta">Por espaço</span>
            </div>

            {ocupacao.length ? (
              <div className="ocupacao-lista">
                {ocupacao.map(item => {
                  const taxa = item.taxa_ocupacao == null
                    ? 0
                    : Math.min(Math.max(Number(item.taxa_ocupacao) * 100, 0), 100);

                  return (
                    <div className="ocupacao-item" key={item.space_id}>
                      <div className="ocupacao-info">
                        <strong>{corrigirAcentuacao(item.space_name)}</strong>
                        <span>{percentual(item.taxa_ocupacao)}</span>
                      </div>
                      <div className="ocupacao-barra">
                        <div style={{ width: `${taxa}%` }} />
                      </div>
                      <div className="ocupacao-detalhes">
                        <span>{numero(item.horas_reservadas)} h reservadas</span>
                        <span>{numero(item.horas_disponiveis)} h disponíveis</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="relatorio-sem-dados">Não há dados de ocupação.</p>
            )}
          </section>

          <section className="relatorios-bloco">
            <div className="bloco-cabecalho">
              <div>
                <h2>Horas de uso por espaço e mês</h2>
                <p>Volume de utilização registrado nas reservas aprovadas.</p>
              </div>
              <span className="bloco-etiqueta">Histórico mensal</span>
            </div>

            {uso.length ? (
              <div className="uso-grafico">
                {uso.map((item, index) => {
                  const horas = Number(item.horas_uso || 0);
                  const largura = (horas / maiorUso) * 100;

                  return (
                    <div className="uso-item" key={`${item.space_id}-${item.mes}-${index}`}>
                      <div className="uso-legenda">
                        <strong>{corrigirAcentuacao(item.space_name)}</strong>
                        <span>{formatarMes(item.mes)}</span>
                      </div>
                      <div className="uso-barra-fundo">
                        <div style={{ width: `${largura}%` }} />
                      </div>
                      <div className="uso-valores">
                        <strong>{numero(horas)} h</strong>
                        <span>{item.reservas} reservas</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="relatorio-sem-dados">Não há dados de utilização.</p>
            )}
          </section>

          <section className="relatorios-bloco">
            <div className="bloco-cabecalho">
              <div>
                <h2>Horários de pico</h2>
                <p>Faixas de horário com maior concentração de reservas aprovadas.</p>
              </div>
              <span className="bloco-etiqueta">Top 10</span>
            </div>

            {picos.length ? (
              <div className="tabela-responsiva">
                <table className="tabela-relatorios">
                  <thead>
                    <tr>
                      <th>Espaço</th>
                      <th>Dia da semana</th>
                      <th>Horário</th>
                      <th>Reservas</th>
                      <th>Intensidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {picos.map((item, index) => (
                      <tr key={`${item.space_id}-${item.day_of_week}-${item.hora}-${index}`}>
                        <td>{corrigirAcentuacao(item.space_name)}</td>
                        <td>{nomeDia(item.day_of_week)}</td>
                        <td>{String(item.hora).padStart(2, '0')}:00</td>
                        <td><strong>{item.reservas}</strong></td>
                        <td>
                          <div className="pico-barra-fundo">
                            <div style={{ width: `${(Number(item.reservas) / maiorPico) * 100}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="relatorio-sem-dados">Não há dados de horários de pico.</p>
            )}
          </section>

          <section className="relatorios-bloco">
            <div className="bloco-cabecalho">
              <div>
                <h2>Perfil dos solicitantes</h2>
                <p>Resumo das solicitações por pessoa ou empresa.</p>
              </div>
              <span className="bloco-etiqueta">{solicitantes.length} solicitantes</span>
            </div>

            {solicitantes.length ? (
              <div className="tabela-responsiva">
                <table className="tabela-relatorios">
                  <thead>
                    <tr>
                      <th>Solicitante</th>
                      <th>Empresa</th>
                      <th>Tipo</th>
                      <th>Total</th>
                      <th>Aprovadas</th>
                      <th>Recusadas</th>
                      <th>Canceladas</th>
                      <th>Pendentes</th>
                      <th>Horas aprovadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {solicitantes.map(item => (
                      <tr key={item.user_id}>
                        <td><strong>{corrigirAcentuacao(item.user_name)}</strong></td>
                        <td>{corrigirAcentuacao(item.company_name) || '—'}</td>
                        <td>
                          <span className="tipo-solicitante">
                            {item.tipo === 'EMPRESA' ? 'Empresa' : 'Pessoa física'}
                          </span>
                        </td>
                        <td>{item.total_reservas}</td>
                        <td><span className="status-relatorio aprovado">{item.aprovadas}</span></td>
                        <td><span className="status-relatorio recusado">{item.recusadas}</span></td>
                        <td>{item.canceladas}</td>
                        <td><span className="status-relatorio pendente">{item.pendentes}</span></td>
                        <td>{numero(item.horas_aprovadas)} h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="relatorio-sem-dados">Não há dados de solicitantes.</p>
            )}
          </section>

          <p className="relatorios-nota">
            Observação: a taxa de ocupação considera o período selecionado. Os dados de horas de uso,
            horários de pico e perfil dos solicitantes seguem o histórico completo retornado pelo sistema.
          </p>
        </>
      )}
    </main>
  );
}

export default Relatorios;
