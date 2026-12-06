import { useState } from 'react';
import Icone from '../../components/Icone';
import { Alerta } from '../../components/ui';
import { api } from '../../services/api';

function Login({ irParaCadastro, aoEntrar, aviso }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function entrar(evento) {
    evento.preventDefault();
    setCarregando(true);
    setErro('');

    try {
      const resposta = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password: senha })
      });

      localStorage.setItem('token', resposta.token);
      localStorage.setItem('usuario', JSON.stringify(resposta.user));
      aoEntrar(resposta.user);
    } catch (erro) {
      setErro(erro.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={entrar}>
        <div className="brand login-brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>SGEC</strong>
            <span>Portal do solicitante</span>
          </div>
        </div>

        <h1>Entrar na sua conta</h1>
        <p className="login-subtitle">
          Reserve salas de reunião, laboratórios e estações de coworking.
        </p>

        {erro && <Alerta tipo="error">{erro}</Alerta>}
        {!erro && aviso && <Alerta tipo={aviso.tipo}>{aviso.texto}</Alerta>}

        <label className="field">
          <span className="field-label">E-mail</span>
          <div className="input-icon">
            <Icone nome="mail" />
            <input
              className="input"
              type="email"
              autoComplete="username"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </label>

        <label className="field">
          <span className="field-label">Senha</span>
          <div className="input-icon">
            <Icone nome="lock" />
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>
        </label>

        <button className="btn btn-primary btn-block" type="submit" disabled={carregando}>
          {carregando ? 'Entrando...' : 'Entrar'}
        </button>

        <p className="login-footer">
          Ainda não tem conta?{' '}
          <button className="text-button" type="button" onClick={irParaCadastro}>
            Criar conta
          </button>
        </p>

      </form>
    </div>
  );
}

export default Login;