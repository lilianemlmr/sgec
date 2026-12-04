
import { useEffect, useState } from 'react';
import { api } from '../../services/api';

function Catalogo({ aoReservar }) {
  const [espacos, setEspacos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    async function carregarEspacos() {
      try {
        const dados = await api('/spaces');
        setEspacos(dados);
      } catch (erro) {
        setErro(erro.message || 'Não foi possível carregar os espaços.');
      } finally {
        setCarregando(false);
      }
    }

    carregarEspacos();
  }, []);

  if (carregando) {
    return (
      <main className="catalogo">
        <h1>Catálogo de espaços</h1>
        <p>Carregando espaços...</p>
      </main>
    );
  }

  if (erro) {
    return (
      <main className="catalogo">
        <h1>Catálogo de espaços</h1>
        <p>{erro}</p>
        <button onClick={() => window.location.reload()}>
          Tentar novamente
        </button>
      </main>
    );
  }

  return (
    <main className="catalogo">
      <h1>Catálogo de espaços</h1>
      <p>Escolha o espaço que deseja reservar.</p>

      <div className="lista-espacos">
        {espacos.length === 0 ? (
          <p>Nenhum espaço disponível no catálogo.</p>
        ) : (
          espacos.map((espaco) => (
            <article className="espaco-card" key={espaco.id}>
              <span className="disponivel">
                Consulte os horários
              </span>

              <h2>{espaco.name}</h2>
              <p>{espaco.description || 'Sem descrição cadastrada.'}</p>

              <p>
                Capacidade: {espaco.capacity} pessoas
              </p>

              <button
                onClick={() => aoReservar(espaco)}
              >
                Reservar espaço
              </button>
            </article>
          ))
        )}
      </div>
    </main>
  );
}

export default Catalogo;
