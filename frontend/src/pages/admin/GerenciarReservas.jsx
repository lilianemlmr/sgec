
import { useEffect, useState } from 'react';
import { api } from '../../services/api';

function GerenciarReservas() {
  const [reservas, setReservas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Corrige problemas comuns de acentuação na exibição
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

  async function carregarReservas() {
    setCarregando(true);
    setErro('');

    try {
      const dados = await api('/bookings?status=PENDING');
      setReservas(dados);
    } catch (error) {
      setErro(error.message || 'Não foi possível carregar as reservas.');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarReservas();
  }, []);

  async function aprovar(id) {
    if (!window.confirm('Deseja aprovar esta reserva?')) return;

    try {
      await api(`/bookings/${id}/approve`, {
        method: 'PATCH'
      });

      alert('Reserva aprovada com sucesso!');
      await carregarReservas();
    } catch (error) {
      alert(error.message || 'Não foi possível aprovar a reserva.');
    }
  }

  async function rejeitar(id) {
    const reason = window.prompt('Informe o motivo da rejeição:');

    if (reason === null) return;

    try {
      await api(`/bookings/${id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ reason })
      });

      alert('Reserva rejeitada com sucesso!');
      await carregarReservas();
    } catch (error) {
      alert(error.message || 'Não foi possível rejeitar a reserva.');
    }
  }

  function formatarData(valor) {
    return new Date(valor).toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    });
  }

  function formatarHora(valor) {
    return new Date(valor).toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  if (carregando) {
    return (
      <main className="container">
        <p>Carregando reservas...</p>
      </main>
    );
  }

  return (
    <main className="container">
      <h1>Gerenciar reservas</h1>

      <p>Analise as solicitações e aprove ou rejeite as reservas.</p>

      <button onClick={carregarReservas}>
        Atualizar lista
      </button>

      {erro && <p>{erro}</p>}

      {!erro && reservas.length === 0 && (
        <p>Não existem reservas pendentes no momento.</p>
      )}

      {reservas.map((reserva) => (
        <section key={reserva.id} className="card-reserva">
          <h3>{corrigirAcentuacao(reserva.space_name)}</h3>

          <p>
            <strong>Solicitante:</strong>{' '}
            {corrigirAcentuacao(reserva.user_name)}
          </p>

          <p>
            <strong>Data:</strong>{' '}
            {formatarData(reserva.start_datetime)}
          </p>

          <p>
            <strong>Horário:</strong>{' '}
            {formatarHora(reserva.start_datetime)} até{' '}
            {formatarHora(reserva.end_datetime)}
          </p>

          <p>
            <strong>Status:</strong> Pendente
          </p>

          <button onClick={() => aprovar(reserva.id)}>
            Aprovar
          </button>

          <button onClick={() => rejeitar(reserva.id)}>
            Rejeitar
          </button>
        </section>
      ))}
    </main>
  );
}

export default GerenciarReservas;
