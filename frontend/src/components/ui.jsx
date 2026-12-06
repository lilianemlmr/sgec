import Icone from './Icone';
import { CORES_STATUS, NOMES_STATUS } from '../utils/formatacao';

export function StatusReserva({ status }) {
  return (
    <span className={`status ${CORES_STATUS[status] || 'gray'}`}>
      <i />
      {NOMES_STATUS[status] || status}
    </span>
  );
}

export function Carregando({ texto = 'Carregando...' }) {
  return (
    <div className="state-block" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

export function Erro({ mensagem, tentarDeNovo }) {
  return (
    <div className="state-block error" role="alert">
      <Icone nome="alert" />
      <p>{mensagem}</p>
      {tentarDeNovo && (
        <button className="btn btn-secondary btn-sm" type="button" onClick={tentarDeNovo}>
          <Icone nome="refresh" />
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function Vazio({ icone = 'info', titulo, descricao, acao }) {
  return (
    <div className="state-block">
      <Icone nome={icone} />
      <strong>{titulo}</strong>
      {descricao && <p>{descricao}</p>}
      {acao}
    </div>
  );
}

export function Alerta({ tipo = 'info', children }) {
  const icones = { info: 'info', warn: 'alert', error: 'alert', success: 'checkCircle' };

  return (
    <div className={`alert alert-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <Icone nome={icones[tipo]} />
      <p>{children}</p>
    </div>
  );
}

export function Modal({ titulo, descricao, fechar, rodape, children }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(evento) => evento.target === evento.currentTarget && fechar()}
    >
      <div className="modal modal-sm" role="dialog" aria-modal="true">
        <header className="modal-header">
          <div>
            <h2>{titulo}</h2>
            {descricao && <p>{descricao}</p>}
          </div>
          <button className="row-action" type="button" aria-label="Fechar" onClick={fechar}>
            <Icone nome="close" />
          </button>
        </header>

        <div className="modal-body">{children}</div>

        {rodape && <footer className="modal-footer">{rodape}</footer>}
      </div>
    </div>
  );
}