
import { useState } from 'react';
import { api } from '../../services/api';

function Login({ irParaCadastro, aoEntrar }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function entrar(evento) {
    evento.preventDefault();
    setCarregando(true);

    try {
      const resposta = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password: senha
        })
      });

      localStorage.setItem('token', resposta.token);
      localStorage.setItem('usuario', JSON.stringify(resposta.user));

      aoEntrar(resposta.user);
    } catch (erro) {
      alert(erro.message || 'E-mail ou senha incorretos.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>SGEC</h1>
        <p>Sistema de Gestão de Espaços Compartilhados</p>

        <h2>Entrar na sua conta</h2>

        <form onSubmit={entrar}>
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            type="email"
            placeholder="Digite seu e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            type="password"
            placeholder="Digite sua senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />

          <button type="submit" disabled={carregando}>
            {carregando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p>Não possui uma conta?</p>

        <button
          className="botao-secundario"
          onClick={irParaCadastro}
        >
          Criar conta
        </button>
      </div>
    </div>
  );
}

export default Login;
