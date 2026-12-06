import { useState } from 'react';
import Icone from '../../components/Icone';
import { Carregando, Erro, Vazio } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { TIPOS_ESPACO } from '../../utils/formatacao';

const FILTROS = [
  { valor: 'TODOS', nome: 'Todos' },
  { valor: 'COWORKING', nome: 'Coworking' },
  { valor: 'LAB', nome: 'Laboratórios' },
  { valor: 'MEETING_ROOM', nome: 'Salas de reunião' }
];

function Catalogo({ aoEscolher }) {
  const espacos = useApi('/spaces');
  const [filtro, setFiltro] = useState('TODOS');
  const [busca, setBusca] = useState('');

  const lista = espacos.dados || [];
  const termo = busca.trim().toLowerCase();

  const visiveis = lista
    .filter((espaco) => filtro === 'TODOS' || espaco.type === filtro)
    .filter((espaco) => espaco.name.toLowerCase().includes(termo));

  return (
    <>
      <div className="page-intro">
        <div>
          <h2>Escolha um espaço</h2>
          <p>Veja a capacidade, os equipamentos e as regras de uso antes de reservar.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="chip-group" role="tablist" aria-label="Filtrar por tipo">
          {FILTROS.map((opcao) => {
            const quantidade =
              opcao.valor === 'TODOS'
                ? lista.length
                : lista.filter((espaco) => espaco.type === opcao.valor).length;

            return (
              <button
                key={opcao.valor}
                type="button"
                className={`chip ${filtro === opcao.valor ? 'chip-active' : ''}`}
                onClick={() => setFiltro(opcao.valor)}
              >
                {opcao.nome}
                <span className="chip-count">{quantidade}</span>
              </button>
            );
          })}
        </div>

        <div className="toolbar-spacer" />

        <div className="search-input">
          <Icone nome="search" />
          <input
            className="input"
            placeholder="Buscar pelo nome"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {espacos.carregando && <Carregando texto="Carregando espaços..." />}

      {espacos.erro && <Erro mensagem={espacos.erro} tentarDeNovo={espacos.recarregar} />}

      {!espacos.carregando && !espacos.erro && visiveis.length === 0 && (
        <Vazio icone="search" titulo="Nenhum espaço encontrado" descricao="Tente outro filtro ou outro nome." />
      )}

      {!espacos.carregando && visiveis.length > 0 && (
        <div className="card-grid">
          {visiveis.map((espaco) => {
            const tipo = TIPOS_ESPACO[espaco.type] || { nome: espaco.type, icone: 'building', cor: 'blue' };

            return (
              <article className="card space-card" key={espaco.id}>
                <div className={`space-cover ${tipo.cor}`}>
                  <Icone nome={tipo.icone} />
                  <span className={`status ${tipo.cor}`}>
                    <i />
                    {tipo.nome}
                  </span>
                </div>

                <div className="card-header">
                  <h3>{espaco.name}</h3>
                </div>

                <p>{espaco.description || 'Sem descrição cadastrada.'}</p>

                <div className="meta-list">
                  <span>
                    <Icone nome="users" />
                    Até {espaco.capacity} pessoas
                  </span>
                  {espaco.equipamentos?.length > 0 && (
                    <span>
                      <Icone nome="tool" />
                      {espaco.equipamentos.length} tipo(s) de equipamento
                    </span>
                  )}
                </div>

                {espaco.equipamentos?.length > 0 && (
                  <ul className="equipment-list">
                    {espaco.equipamentos.map((equipamento) => (
                      <li key={equipamento.name}>
                        {equipamento.quantity}× {equipamento.name}
                      </li>
                    ))}
                  </ul>
                )}

                {espaco.terms_of_use && (
                  <details className="terms">
                    <summary>Termos de uso</summary>
                    <p>{espaco.terms_of_use}</p>
                  </details>
                )}

                <div className="card-footer">
                  <button className="btn btn-primary btn-block" type="button" onClick={() => aoEscolher(espaco)}>
                    <Icone nome="calendar" />
                    Ver horários
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

export default Catalogo;