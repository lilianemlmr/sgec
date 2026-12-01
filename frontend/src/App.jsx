import { useState } from 'react';
import Login from './pages/solicitante/Login';
import Cadastro from './pages/solicitante/Cadastro';
import Catalogo from './pages/solicitante/Catalogo';
import Calendario from './pages/solicitante/Calendario';
import Reserva from './pages/solicitante/Reserva';
import MeusAgendamentos from './pages/solicitante/MeusAgendamentos';
import Navbar from './components/Navbar';
import './styles/solicitante.css';

function App() {
  const [pagina, setPagina] = useState('login');
  const [espaco, setEspaco] = useState(null);
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [reservas, setReservas] = useState([]);

  function cancelarReserva(id) {
    setReservas((anteriores) =>
      anteriores.map((reserva) =>
        reserva.id === id
          ? { ...reserva, status: 'Cancelada' }
          : reserva
      )
    );
  }

  if (pagina === 'cadastro') {
    return (
      <Cadastro
        voltarLogin={() => setPagina('login')}
      />
    );
  }

  if (pagina === 'login') {
    return (
      <Login
        irParaCadastro={() => setPagina('cadastro')}
        aoEntrar={() => setPagina('catalogo')}
      />
    );
  }

  return (
    <>
      <Navbar
        navegar={setPagina}
        sair={() => {
          setReservas([]);
          setPagina('login');
        }}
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
          confirmar={(novaReserva) => {
            setReservas((anteriores) => [
              ...anteriores,
              {
                ...novaReserva,
                id: crypto.randomUUID()
              }
            ]);

            alert('Reserva solicitada com sucesso!');
            setPagina('agendamentos');
          }}
        />
      )}

      {pagina === 'agendamentos' && (
        <MeusAgendamentos
          reservas={reservas}
          cancelar={cancelarReserva}
        />
      )}
    </>
  );
}

export default App;