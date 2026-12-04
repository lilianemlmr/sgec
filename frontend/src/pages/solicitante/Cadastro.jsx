
import { useState } from 'react';
import { api } from '../../services/api';

function Cadastro({ voltarLogin }) {
  const [tipo, setTipo] = useState('CPF');
  const [carregando, setCarregando] = useState(false);

  const [nome, setNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cpfResponsavel, setCpfResponsavel] = useState('');

  async function cadastrar(evento) {
    evento.preventDefault();
    setCarregando(true);

    try {
      if (tipo === 'CPF') {
        await api('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: nome,
            email,
            password: senha,
            cpf_cnpj: documento
          })
        });
      } else {
        await api('/auth/register-company', {
          method: 'POST',
          body: JSON.stringify({
            name: nome,
            email,
            password: senha,
            company: {
              corporate_name: razaoSocial,
              trade_name: nomeFantasia,
              cnpj: documento,
              phone: telefone,
              legal_rep_name: nome,
              legal_rep_cpf: cpfResponsavel
            }
          })
        });
      }

      alert('Cadastro realizado com sucesso!');
      voltarLogin();

    } catch (erro) {
      alert(erro.message || 'Não foi possível realizar o cadastro.');
    } finally {
      setCarregando(false);
    }
  }

  function mudarTipo(novoTipo) {
    setTipo(novoTipo);
    setNome('');
    setDocumento('');
    setRazaoSocial('');
    setNomeFantasia('');
    setTelefone('');
    setCpfResponsavel('');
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
            onChange={(e) => mudarTipo(e.target.value)}
          >
            <option value="CPF">Pessoa física</option>
            <option value="CNPJ">Pessoa jurídica</option>
          </select>

          {tipo === 'CPF' ? (
            <>
              <label htmlFor="nome">Nome completo</label>
              <input
                id="nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />

              <label htmlFor="documento">CPF</label>
              <input
                id="documento"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{11}"
                maxLength={11}
                placeholder="Digite seu CPF sem pontuação"
                value={documento}
                onChange={(e) =>
                  setDocumento(e.target.value.replace(/\D/g, ''))
                }
                required
              />
            </>
          ) : (
            <>
              <label htmlFor="razaoSocial">Razão social</label>
              <input
                id="razaoSocial"
                type="text"
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
                required
              />

              <label htmlFor="nomeFantasia">Nome fantasia</label>
              <input
                id="nomeFantasia"
                type="text"
                value={nomeFantasia}
                onChange={(e) => setNomeFantasia(e.target.value)}
              />

              <label htmlFor="documento">CNPJ</label>
              <input
                id="documento"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{14}"
                maxLength={14}
                placeholder="Digite seu CNPJ sem pontuação"
                value={documento}
                onChange={(e) =>
                  setDocumento(e.target.value.replace(/\D/g, ''))
                }
                required
              />

              <label htmlFor="nome">Nome do responsável legal</label>
              <input
                id="nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />

              <label htmlFor="cpfResponsavel">CPF do responsável</label>
              <input
                id="cpfResponsavel"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{11}"
                maxLength={11}
                value={cpfResponsavel}
                onChange={(e) =>
                  setCpfResponsavel(e.target.value.replace(/\D/g, ''))
                }
                required
              />

              <label htmlFor="telefone">Telefone</label>
              <input
                id="telefone"
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </>
          )}

          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            type="password"
            minLength={6}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />

          <button type="submit" disabled={carregando}>
            {carregando ? 'Cadastrando...' : 'Cadastrar'}
          </button>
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
