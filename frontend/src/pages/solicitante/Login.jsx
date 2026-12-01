import { useState } from 'react';

function Login({ irParaCadastro, aoEntrar }) {
  const [documento, setDocumento] = useState('');
  const [senha, setSenha] = useState('');

  function entrar(evento) {
    evento.preventDefault();
    aoEntrar();
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>SGEC</h1>
        <p>Sistema de Gestão de Espaços Compartilhados</p>

        <h2>Entrar na sua conta</h2>

        <form onSubmit={entrar}>
          <label htmlFor="documento">CPF ou CNPJ</label>
          <input
            id="documento"
            type="text"
            placeholder="Digite seu CPF ou CNPJ"
            value={documento}
            onChange={(e) => setDocumento(e.target.value)}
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

          <button type="submit">Entrar</button>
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