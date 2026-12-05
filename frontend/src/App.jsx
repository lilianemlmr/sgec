
import { useEffect, useState } from 'react';
import Login from './pages/solicitante/Login';
import Cadastro from './pages/solicitante/Cadastro';
import Catalogo from './pages/solicitante/Catalogo';
import Calendario from './pages/solicitante/Calendario';
import Reserva from './pages/solicitante/Reserva';
import MeusAgendamentos from './pages/solicitante/MeusAgendamentos';
import GerenciarReservas from './pages/admin/GerenciarReservas';
import Relatorios from './pages/admin/Relatorios';
import Navbar from './components/Navbar';
import { api } from './services/api';
import './styles/solicitante.css';

function App() {
  const [pagina, setPagina] = useState('login');

  const [usuario, setUsuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario')) || null;
    } catch {
      return null;
    }
  });

  const [espaco, setEspaco] = useState(null);
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [reservas, setReservas] = useState([]);
  const [carregandoReservas, setCarregandoReservas] = useState(false);

  function entrar(usuarioLogado) {
    setUsuario(usuarioLogado);
    setPagina('catalogo');
  }

  function sair() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
    setReservas([]);
    setEspaco(null);
    setPagina('login');
  }

  useEffect(() => {
    if (pagina !== 'agendamentos' || !usuario) return;

    let ativo = true;

    async function carregarReservas() {
      setCarregandoReservas(true);

      try {
        const resposta = await api('/bookings/me');

        if (ativo) {
          setReservas(resposta);
        }
      } catch (erro) {
        alert(erro.message || 'Não foi possível carregar seus agendamentos.');
      } finally {
        if (ativo) {
          setCarregandoReservas(false);
        }
      }
    }

    carregarReservas();

    return () => {
      ativo = false;
    };
  }, [pagina, usuario]);

  async function confirmarReserva(novaReserva) {
    try {
      const inicio = new Date(
        `${novaReserva.data}T${novaReserva.horario}:00-03:00`
      );

      const fim = new Date(inicio.getTime() + 60 * 60 * 1000);

      const observacoes =
        `Finalidade: ${novaReserva.finalidade}\n` +
        `Participantes: ${novaReserva.participantes}`;

      await api('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          space_id: espaco.id,
          start_datetime: inicio.toISOString(),
          end_datetime: fim.toISOString(),
          notes: observacoes
        })
      });

      alert('Reserva solicitada com sucesso!');
      setPagina('agendamentos');
    } catch (erro) {
      alert(erro.message || 'Não foi possível solicitar a reserva.');
    }
  }

  async function cancelarReserva(id) {
    try {
      await api(`/bookings/${id}/cancel`, {
        method: 'PATCH'
      });

      const resposta = await api('/bookings/me');
      setReservas(resposta);

      alert('Reserva cancelada com sucesso!');
    } catch (erro) {
      alert(erro.message || 'Não foi possível cancelar a reserva.');
    }
  }

  if (!usuario) {
    if (pagina === 'cadastro') {
      return <Cadastro voltarLogin={() => setPagina('login')} />;
    }

    return (
      <Login
        irParaCadastro={() => setPagina('cadastro')}
        aoEntrar={entrar}
      />
    );
  }

  return (
    <>
      <Navbar
        navegar={setPagina}
        sair={sair}
        usuario={usuario}
      />

      {pagina === 'catalogo' && (
        <Catalogo
          aoReservar={(local) => {
            setEspaco(local);
            setPagina('calendario');
          }}
        />
      )}

      {pagina === 'calendario' && (
        <Calendario
          espaco={espaco}
          voltar={() => setPagina('catalogo')}
          aoSelecionar={(dia, hora) => {
            setData(dia);
            setHorario(hora);
            setPagina('reserva');
          }}
        />
      )}

      {pagina === 'reserva' && (
        <Reserva
          espaco={espaco}
          data={data}
          horario={horario}
          voltar={() => setPagina('calendario')}
          confirmar={confirmarReserva}
        />
      )}

      {pagina === 'agendamentos' && (
        <MeusAgendamentos
          reservas={reservas}
          cancelar={cancelarReserva}
          carregando={carregandoReservas}
        />
      )}

      {pagina === 'admin' && usuario.role === 'ADMIN' && (
        <GerenciarReservas />
      )}

      {pagina === 'relatorios' && usuario.role === 'ADMIN' && (
        <Relatorios />
      )}
    </>
  );
}

export default App;
