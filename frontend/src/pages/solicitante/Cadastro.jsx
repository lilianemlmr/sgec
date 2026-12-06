import { useState } from 'react';
import { Alerta } from '../../components/ui';
import { api } from '../../services/api';

const somenteNumeros = (valor) => valor.replace(/\D/g, '');

function Cadastro({ voltarLogin }) {
  const [tipo, setTipo] = useState('PF');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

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
    setErro('');

    try {
      if (tipo === 'PF') {
        await api('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: nome,
            email: email.trim(),
            password: senha,
            cpf_cnpj: documento
          })
        });
      } else {
        await api('/auth/register-company', {
          method: 'POST',
          body: JSON.stringify({
            name: nome,
            email: email.trim(),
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

      voltarLogin(true);
    } catch (erro) {
      setErro(erro.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setCarregando(false);
    }
  }

  function mudarTipo(novoTipo) {
    setTipo(novoTipo);
    setErro('');
    setNome('');
    setDocumento('');
    setRazaoSocial('');
    setNomeFantasia('');
    setTelefone('');
    setCpfResponsavel('');
  }

  return (
    <div className="login-page">
      <form className="login-card login-card-wide" onSubmit={cadastrar}>
        <div className="brand login-brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>SGEC</strong>
            <span>Portal do solicitante</span>
          </div>
        </div>

        <h1>Criar conta</h1>
        <p className="login-subtitle">Cadastre-se como pessoa física ou como empresa.</p>

        <div className="chip-group chip-group-full" role="tablist" aria-label="Tipo de cadastro">
          <button
            type="button"
            className={`chip ${tipo === 'PF' ? 'chip-active' : ''}`}
            onClick={() => mudarTipo('PF')}
          >
            Pessoa física
          </button>
          <button
            type="button"
            className={`chip ${tipo === 'PJ' ? 'chip-active' : ''}`}
            onClick={() => mudarTipo('PJ')}
          >
            Empresa
          </button>
        </div>

        {erro && <Alerta tipo="error">{erro}</Alerta>}

        <div className="form-grid">
          {tipo === 'PF' ? (
            <>
              <label className="field">
                <span className="field-label">Nome completo</span>
                <input
                  className="input"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">CPF</span>
                <input
                  className="input"
                  inputMode="numeric"
                  pattern="[0-9]{11}"
                  maxLength={11}
                  placeholder="Somente números"
                  value={documento}
                  onChange={(e) => setDocumento(somenteNumeros(e.target.value))}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label className="field field-full">
                <span className="field-label">Razão social</span>
                <input
                  className="input"
                  value={razaoSocial}
                  onChange={(e) => setRazaoSocial(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Nome fantasia</span>
                <input
                  className="input"
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                />
              </label>

              <label className="field">
                <span className="field-label">CNPJ</span>
                <input
                  className="input"
                  inputMode="numeric"
                  pattern="[0-9]{14}"
                  maxLength={14}
                  placeholder="Somente números"
                  value={documento}
                  onChange={(e) => setDocumento(somenteNumeros(e.target.value))}
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Responsável legal</span>
                <input
                  className="input"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">CPF do responsável</span>
                <input
                  className="input"
                  inputMode="numeric"
                  pattern="[0-9]{11}"
                  maxLength={11}
                  placeholder="Somente números"
                  value={cpfResponsavel}
                  onChange={(e) => setCpfResponsavel(somenteNumeros(e.target.value))}
                  required
                />
              </label>

              <label className="field field-full">
                <span className="field-label">Telefone</span>
                <input
                  className="input"
                  type="tel"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                />
              </label>
            </>
          )}

          <label className="field">
            <span className="field-label">E-mail</span>
            <input
              className="input"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Senha</span>
            <input
              className="input"
              type="password"
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
            <span className="field-hint">Mínimo de 6 caracteres.</span>
          </label>
        </div>

        <button className="btn btn-primary btn-block" type="submit" disabled={carregando}>
          {carregando ? 'Cadastrando...' : 'Criar conta'}
        </button>

        <p className="login-footer">
          Já tem conta?{' '}
          <button className="text-button" type="button" onClick={() => voltarLogin(false)}>
            Entrar
          </button>
        </p>
      </form>
    </div>
  );
}

export default Cadastro;