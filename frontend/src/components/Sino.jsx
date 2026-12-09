import { useEffect, useRef, useState } from 'react';
import Icone from './Icone';
import { formatarDataCurta, formatarHora } from '../utils/formatacao';

const TIPOS = {
  reserva_aprovada: { titulo: 'Reserva aprovada', icone: 'check', cor: 'notif-icon-criada' },
  reserva_recusada: { titulo: 'Reserva recusada', icone: 'x', cor: 'notif-icon-cancelada' },
  reserva_cancelada: { titulo: 'Reserva cancelada', icone: 'x', cor: 'notif-icon-cancelada' }
};

function quando(iso) {
  const minutos = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.floor(minutos / 60)} h`;
  return `${formatarDataCurta(iso)} · ${formatarHora(iso)}`;
}

function Sino({ lista, naoLidas, marcarLida, marcarTodasLidas, abrirReserva }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);

  useEffect(() => {
    if (!aberto) return;

    function clique(evento) {
      if (caixa.current && !caixa.current.contains(evento.target)) setAberto(false);
    }
    function tecla(evento) {
      if (evento.key === 'Escape') setAberto(false);
    }

    document.addEventListener('mousedown', clique);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', clique);
      document.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  function abrir(notificacao) {
    if (!notificacao.lida) marcarLida(notificacao.id);
    setAberto(false);
    abrirReserva(notificacao.reserva_id);
  }

  return (
    <div className="notif-wrap" ref={caixa}>
      <button
        className="icon-button"
        type="button"
        aria-label={naoLidas ? `Notificações (${naoLidas} não lidas)` : 'Notificações'}
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Icone nome="bell" />
        {naoLidas > 0 && <span className="notif-count">{naoLidas > 9 ? '9+' : naoLidas}</span>}
      </button>

      {aberto && (
        <div className="notif-panel" role="dialog" aria-label="Notificações">
          <div className="notif-header">
            <strong>Notificações</strong>
            {naoLidas > 0 && (
              <button type="button" className="notif-link" onClick={marcarTodasLidas}>
                Marcar todas como lidas
              </button>
            )}
          </div>

          {lista.length === 0 ? (
            <p className="notif-vazio">Nenhuma notificação ainda.</p>
          ) : (
            <ul className="notif-list">
              {lista.map((notificacao) => {
                const tipo = TIPOS[notificacao.tipo] || TIPOS.reserva_cancelada;
                return (
                  <li key={notificacao.id}>
                    <button
                      type="button"
                      className={`notif-item ${notificacao.lida ? '' : 'notif-item-nova'}`}
                      onClick={() => abrir(notificacao)}
                    >
                      <span className={`notif-icon ${tipo.cor}`}>
                        <Icone nome={tipo.icone} />
                      </span>
                      <span className="notif-body">
                        <span className="notif-tipo">{tipo.titulo}</span>
                        <span className="notif-msg">{notificacao.mensagem}</span>
                        <span className="notif-time">{quando(notificacao.criada_em)}</span>
                      </span>
                      {!notificacao.lida && <span className="notif-unread" aria-label="Não lida" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default Sino;
