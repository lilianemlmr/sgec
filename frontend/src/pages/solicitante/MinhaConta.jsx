import { useState } from 'react';
import Icone from '../../components/Icone';
import { Alerta, Carregando, Erro } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../services/api';
import { formatarData, formatarDocumento, iniciais } from '../../utils/formatacao';

function MinhaConta({ atualizarUsuario, mostrarAviso }) {
  const conta = useApi('/auth/me');

  if (conta.carregando) return <Carregando texto="Carregando seus dados..." />;
  if (conta.erro) return <Erro mensagem={conta.erro} tentarDeNovo={conta.recarregar} />;

  return (
    <Formularios
      key={conta.dados.id}
      usuario={conta.dados}
      atualizarUsuario={atualizarUsuario}
      mostrarAviso={mostrarAviso}
      recarregar={conta.recarregar}
    />
  );
}

function Formularios({ usuario, atualizarUsuario, mostrarAviso, recarregar }) {
  const ehEmpresa = Boolean(usuario.company_id);

  const [nome, setNome] = useState(usuario.name);
  const [email, setEmail] = useState(usuario.email);
  const [erroDados, setErroDados] = useState('');
  const [salvandoDados, setSalvandoDados] = useState(false);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erroSenha, setErroSenha] = useState('');
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  const dadosMudaram = nome.trim() !== usuario.name || email.trim() !== usuario.email;

  async function salvarDados(evento) {
    evento.preventDefault();
    setErroDados('');
    setSalvandoDados(true);

    try {
      const salvo = await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({ name: nome, email })
      });
      atualizarUsuario(salvo);
      mostrarAviso('Dados atualizados.');
      recarregar();
    } catch (erro) {
      setErroDados(erro.message);
    } finally {
      setSalvandoDados(false);
    }
  }

  async function salvarSenha(evento) {
    evento.preventDefault();
    setErroSenha('');

    if (novaSenha !== confirmacao) {
      setErroSenha('A confirmação não é igual à nova senha.');
      return;
    }

    setSalvandoSenha(true);

    try {
      await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          name: usuario.name,
          email: usuario.email,
          current_password: senhaAtual,
          new_password: novaSenha
        })
      });
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmacao('');
      mostrarAviso('Senha alterada.');
    } catch (erro) {
      setErroSenha(erro.message);
    } finally {
      setSalvandoSenha(false);
    }
  }

  return (
    <>
      <section className="panel account-header">
        <div className="avatar account-avatar">{iniciais(usuario.name)}</div>
        <div>
          <h2>{usuario.name}</h2>
          <p>
            {ehEmpresa ? usuario.corporate_name : 'Pessoa física'} · {formatarDocumento(usuario.cpf_cnpj)} · cliente
            desde {formatarData(usuario.created_at)}
          </p>
        </div>
        <span className={`status ${ehEmpresa ? 'blue' : 'orange'}`}>
          <i />
          {ehEmpresa ? 'Empresa' : 'Pessoa física'}
        </span>
      </section>

      <section className="dashboard-grid account-grid">
        <form className="panel" onSubmit={salvarDados}>
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Cadastro</p>
              <h3>Seus dados</h3>
            </div>
            <Icone nome="user" className="panel-header-icon" />
          </header>

          <div className="panel-body account-form">
            {erroDados && <Alerta tipo="error">{erroDados}</Alerta>}

            <label className="field">
              <span className="field-label">Nome completo</span>
              <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} required />
            </label>

            <label className="field">
              <span className="field-label">E-mail</span>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">{ehEmpresa ? 'CNPJ' : 'CPF'}</span>
              <input className="input" value={formatarDocumento(usuario.cpf_cnpj)} disabled />
              <span className="field-hint">O documento não pode ser alterado.</span>
            </label>

            {ehEmpresa && (
              <label className="field">
                <span className="field-label">Empresa</span>
                <input
                  className="input"
                  value={usuario.trade_name || usuario.corporate_name}
                  disabled
                />
              </label>
            )}

            <div className="account-actions">
              <button className="btn btn-primary" type="submit" disabled={!dadosMudaram || salvandoDados}>
                {salvandoDados ? 'Salvando...' : 'Salvar alterações'}
              </button>
            </div>
          </div>
        </form>

        <form className="panel" onSubmit={salvarSenha}>
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Segurança</p>
              <h3>Alterar senha</h3>
            </div>
            <Icone nome="lock" className="panel-header-icon" />
          </header>

          <div className="panel-body account-form">
            {erroSenha && <Alerta tipo="error">{erroSenha}</Alerta>}

            <label className="field">
              <span className="field-label">Senha atual</span>
              <input
                className="input"
                type="password"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Nova senha</span>
              <input
                className="input"
                type="password"
                minLength={6}
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                required
              />
              <span className="field-hint">Mínimo de 6 caracteres.</span>
            </label>

            <label className="field">
              <span className="field-label">Confirmar nova senha</span>
              <input
                className="input"
                type="password"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                required
              />
            </label>

            <div className="account-actions">
              <button className="btn btn-primary" type="submit" disabled={salvandoSenha}>
                {salvandoSenha ? 'Alterando...' : 'Alterar senha'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </>
  );
}

export default MinhaConta;
