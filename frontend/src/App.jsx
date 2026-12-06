import { useEffect, useState } from 'react';
import Login from './pages/solicitante/Login';
import Cadastro from './pages/solicitante/Cadastro';
import Catalogo from './pages/solicitante/Catalogo';
import Calendario from './pages/solicitante/Calendario';
import Reserva from './pages/solicitante/Reserva';
import MeusAgendamentos from './pages/solicitante/MeusAgendamentos';
import Navbar from './components/Navbar';
import Aviso from './components/Aviso';
import { api } from './services/api';
import './styles/solicitante.css';

function lerUsuario() {
  try {
    return JSON.parse(localStorage.getItem('usuario')) || null;
  } catch {
    return null;
  }
}

function App() {
  const [usuario, setUsuario] = useState(lerUsuario);
  const [pagina, setPagina] = useState(() => (lerUsuario() ? 'catalogo' : 'login'));
  const [aviso, setAviso] = useState(null);

  const [espaco, setEspaco] = useState(null);
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [reservas, setReservas] = useState([]);
  const [carregandoReservas, setCarregandoReservas] = useState(false);

  function mostrarAviso(tipo, texto) {
    setAviso({ tipo, texto });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navegar(novaPagina) {
    setAviso(null);
    setPagina(novaPagina);
  }

  function entrar(usuarioLogado) {
    setUsuario(usuarioLogado);
    navegar('catalogo');
  }

  function sair() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
    setReservas([]);
    setEspaco(null);
    navegar('login');
  }

  function voltarParaLogin(contaCriada) {
    setPagina('login');
    setAviso(
      contaCriada
        ? { tipo: 'sucesso', texto: 'Conta criada! Entre com seu e-mail e senha.' }
        : null
    );
  }

  useEffect(() => {
    function aoExpirarSessao() {
      setUsuario(null);
      setReservas([]);
      setEspaco(null);
      setPagina('login');
      setAviso({ tipo: 'erro', texto: 'Sua sessão expirou. Entre novamente.' });
    }

    window.addEventListener('sessao-expirada', aoExpirarSessao);
    return () => window.removeEventListener('sessao-expirada', aoExpirarSessao);
  }, []);

  useEffect(() => {
    if (pagina !== 'agendamentos' || !usuario) return;

    let ativo = true;

    async function carregarReservas() {
      setCarregandoReservas(true);

      try {
        const resposta = await api('/bookings/me');
        if (ativo) setReservas(resposta);
      } catch (erro) {
        if (ativo) mostrarAviso('erro', erro.message);
      } finally {
        if (ativo) setCarregandoReservas(false);
      }
    }

    carregarReservas();

    return () => {
      ativo = false;
    };
  }, [pagina, usuario]);

  async function confirmarReserva(novaReserva) {
    try {
      const inicio = new Date(`${novaReserva.data}T${novaReserva.horario}:00-03:00`);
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

      setPagina('agendamentos');
      mostrarAviso('sucesso', 'Reserva solicitada! Ela fica pendente até a aprovação da equipe.');
    } catch (erro) {
      mostrarAviso('erro', erro.message);
    }
  }

  async function cancelarReserva(id) {
    try {
      await api(`/bookings/${id}/cancel`, { method: 'PATCH' });

      const resposta = await api('/bookings/me');
      setReservas(resposta);

      mostrarAviso('sucesso', 'Reserva cancelada.');
    } catch (erro) {
      mostrarAviso('erro', erro.message);
    }
  }

  if (!usuario) {
    if (pagina === 'cadastro') {
      return <Cadastro voltarLogin={voltarParaLogin} />;
    }

    return (
      <Login
        irParaCadastro={() => navegar('cadastro')}
        aoEntrar={entrar}
        aviso={aviso}
      />
    );
  }

  return (
    <>
      <Navbar navegar={navegar} sair={sair} />

      {aviso && (
        <div className="aviso-area">
          <Aviso aviso={aviso} fechar={() => setAviso(null)} />
        </div>
      )}

      {pagina === 'catalogo' && (
        <Catalogo
          aoReservar={(local) => {
            setEspaco(local);
            navegar('calendario');
          }}
        />
      )}

      {pagina === 'calendario' && (
        <Calendario
          espaco={espaco}
          voltar={() => navegar('catalogo')}
          aoSelecionar={(dia, hora) => {
            setData(dia);
            setHorario(hora);
            navegar('reserva');
          }}
        />
      )}

      {pagina === 'reserva' && (
        <Reserva
          espaco={espaco}
          data={data}
          horario={horario}
          voltar={() => navegar('calendario')}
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
    </>
  );
}

export default App;