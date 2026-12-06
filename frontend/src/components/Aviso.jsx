import '../styles/aviso.css';

function Aviso({ aviso, fechar }) {
  if (!aviso) return null;

  return (
    <div
      className={`aviso aviso-${aviso.tipo}`}
      role={aviso.tipo === 'erro' ? 'alert' : 'status'}
    >
      <span>{aviso.texto}</span>

      {fechar && (
        <button type="button" onClick={fechar} aria-label="Fechar aviso">
          ×
        </button>
      )}
    </div>
  );
}

export default Aviso;