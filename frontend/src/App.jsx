import { useCallback, useEffect, useState } from 'react';
import Layout from './components/Layout';
import { useNotificacoes } from './hooks/useNotificacoes';
import Login from './pages/solicitante/Login';
import Cadastro from './pages/solicitante/Cadastro';
import Inicio from './pages/solicitante/Inicio';
import Catalogo from './pages/solicitante/Catalogo';
import Calendario from './pages/solicitante/Calendario';
import Reserva from './pages/solicitante/Reserva';
import MeusAgendamentos from './pages/solicitante/MeusAgendamentos';
import DetalheReserva from './pages/solicitante/DetalheReserva';
import MinhaConta from './pages/solicitante/MinhaConta';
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
  const [pagina, setPagina] = useState(() => (lerUsuario() ? 'inicio' : 'login'));
  const [avisoLogin, setAvisoLogin] = useState(null);
  const [avisos, setAvisos] = useState([]);

  const [espaco, setEspaco] = useState(null);
  const [escolha, setEscolha] = useState(null);
  const [reservaId, setReservaId] = useState(null);

  const mostrarAviso = useCallback((texto, tipo = 'success') => {
    const id = Date.now() + Math.random();
    setAvisos((lista) => [...lista, { id, texto, tipo }]);
    window.setTimeout(() => {
      setAvisos((lista) => lista.filter((aviso) => aviso.id !== id));
    }, 4500);
  }, []);

  const [versaoDados, setVersaoDados] = useState(0);

  const notificacoes = useNotificacoes(usuario?.id, (notificacao) => {
    mostrarAviso(notificacao.mensagem, notificacao.tipo === 'reserva_aprovada' ? 'success' : 'error');
    setVersaoDados((versao) => versao + 1);
  });

  function navegar(novaPagina) {
    setPagina(novaPagina);
    window.scrollTo({ top: 0 });
  }

  function entrar(usuarioLogado) {
    setUsuario(usuarioLogado);
    setAvisoLogin(null);
    navegar('inicio');
  }

  function atualizarUsuario(dados) {
    const atualizado = { ...usuario, name: dados.name, email: dados.email };
    localStorage.setItem('usuario', JSON.stringify(atualizado));
    setUsuario(atualizado);
  }

  function sair() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
    setEspaco(null);
    setEscolha(null);
    setReservaId(null);
    navegar('login');
  }

  useEffect(() => {
    function aoExpirarSessao() {
      setUsuario(null);
      setPagina('login');
      setAvisoLogin({ tipo: 'error', texto: 'Sua sessão expirou. Entre novamente.' });
    }

    window.addEventListener('sessao-expirada', aoExpirarSessao);
    return () => window.removeEventListener('sessao-expirada', aoExpirarSessao);
  }, []);

  function abrirAgenda(espacoEscolhido) {
    setEspaco(espacoEscolhido);
    setEscolha(null);
    navegar('agenda');
  }

  function abrirDetalhe(id) {
    setReservaId(id);
    navegar('detalhe');
  }

  if (!usuario) {
    if (pagina === 'cadastro') {
      return (
        <Cadastro
          voltarLogin={(contaCriada) => {
            setAvisoLogin(
              contaCriada
                ? { tipo: 'success', texto: 'Conta criada! Entre com seu e-mail e senha.' }
                : null
            );
            navegar('login');
          }}
        />
      );
    }

    return (
      <Login
        aviso={avisoLogin}
        aoEntrar={entrar}
        irParaCadastro={() => {
          setAvisoLogin(null);
          navegar('cadastro');
        }}
      />
    );
  }

  return (
    <Layout
      usuario={usuario}
      paginaAtual={pagina}
      navegar={navegar}
      sair={sair}
      avisos={avisos}
      notificacoes={notificacoes}
      abrirReserva={abrirDetalhe}
    >
      {pagina === 'inicio' && (
        <Inicio key={versaoDados} usuario={usuario} navegar={navegar} abrirDetalhe={abrirDetalhe} />
      )}

      {pagina === 'espacos' && <Catalogo aoEscolher={abrirAgenda} />}

      {pagina === 'agenda' && espaco && (
        <Calendario
          espaco={espaco}
          voltar={() => navegar('espacos')}
          aoContinuar={(novaEscolha) => {
            setEscolha(novaEscolha);
            navegar('reserva');
          }}
        />
      )}

      {pagina === 'reserva' && espaco && escolha && (
        <Reserva
          espaco={espaco}
          escolha={escolha}
          voltar={() => navegar('agenda')}
          aoConcluir={() => {
            mostrarAviso('Reserva solicitada! Ela fica pendente até a aprovação da equipe.');
            navegar('agendamentos');
          }}
        />
      )}

      {pagina === 'agendamentos' && <MeusAgendamentos key={versaoDados} abrirDetalhe={abrirDetalhe} />}

      {pagina === 'detalhe' && reservaId && (
        <DetalheReserva
          key={`${reservaId}-${versaoDados}`}
          reservaId={reservaId}
          voltar={() => navegar('agendamentos')}
          mostrarAviso={mostrarAviso}
        />
      )}

      {pagina === 'conta' && <MinhaConta atualizarUsuario={atualizarUsuario} mostrarAviso={mostrarAviso} />}
    </Layout>
  );
}

export default App;