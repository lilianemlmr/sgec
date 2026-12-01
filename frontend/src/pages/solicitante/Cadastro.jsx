import { useState } from 'react';

function Cadastro({ voltarLogin }) {
  const [tipo, setTipo] = useState('CPF');

  function cadastrar(evento) {
    evento.preventDefault();
    alert('Cadastro de teste realizado!');
    voltarLogin();
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>SGEC</h1>
        <p>Sistema de Gestão de Espaços Compartilhados</p>

        <h2>Criar conta</h2>

        <form onSubmit={cadastrar}>
          <label htmlFor="tipo">Tipo de pessoa</label>
          <select
            id="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          >
            <option value="CPF">Pessoa física</option>
            <option value="CNPJ">Pessoa jurídica</option>
          </select>

          <label htmlFor="nome">
            {tipo === 'CPF' ? 'Nome completo' : 'Razão social'}
          </label>
          <input id="nome" type="text" required />

          <label htmlFor="documento">{tipo}</label>
          <input
            id="documento"
            type="text"
            inputMode="numeric"
            pattern={tipo === 'CPF' ? '[0-9]{11}' : '[0-9]{14}'}
            maxLength={tipo === 'CPF' ? 11 : 14}
            placeholder={`Digite seu ${tipo} sem pontuação`}
            required
          />

          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" required />

          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            type="password"
            minLength={6}
            required
          />

          <button type="submit">Cadastrar</button>
        </form>

        <p>Já possui uma conta?</p>

        <button
          className="botao-secundario"
          onClick={voltarLogin}
        >
          Voltar para o login
        </button>
      </div>
    </div>
  );
}

export default Cadastro;