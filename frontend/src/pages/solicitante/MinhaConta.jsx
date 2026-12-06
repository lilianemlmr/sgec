import Icone from '../../components/Icone';
import { Carregando, Erro } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { formatarData, formatarDocumento, iniciais } from '../../utils/formatacao';

const PERFIS = {
  CLIENT: 'Solicitante',
  ADMIN: 'Administrador',
  RECEPTION: 'Recepção'
};

function MinhaConta() {
  const conta = useApi('/auth/me');

  if (conta.carregando) return <Carregando texto="Carregando seus dados..." />;
  if (conta.erro) return <Erro mensagem={conta.erro} tentarDeNovo={conta.recarregar} />;

  const usuario = conta.dados;
  const ehEmpresa = Boolean(usuario.company_id);

  return (
    <>
      <section className="panel account-header">
        <div className="avatar account-avatar">{iniciais(usuario.name)}</div>
        <div>
          <h2>{usuario.name}</h2>
          <p>{usuario.email}</p>
        </div>
        <span className="status blue">
          <i />
          {ehEmpresa ? 'Empresa' : 'Pessoa física'}
        </span>
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Cadastro</p>
              <h3>Dados da conta</h3>
            </div>
            <Icone nome="user" className="panel-header-icon" />
          </header>

          <div className="panel-body">
            <dl className="detail-list">
              <dt>Nome</dt>
              <dd>{usuario.name}</dd>

              <dt>E-mail</dt>
              <dd>{usuario.email}</dd>

              <dt>{ehEmpresa ? 'CNPJ' : 'CPF'}</dt>
              <dd>{formatarDocumento(usuario.cpf_cnpj)}</dd>

              <dt>Perfil</dt>
              <dd>{PERFIS[usuario.role] || usuario.role}</dd>

              <dt>Cliente desde</dt>
              <dd>{formatarData(usuario.created_at)}</dd>
            </dl>
          </div>
        </article>

        <article className="panel">
          <header className="panel-header">
            <div>
              <p className="panel-kicker">Pessoa jurídica</p>
              <h3>Empresa</h3>
            </div>
            <Icone nome="building" className="panel-header-icon" />
          </header>

          <div className="panel-body">
            {ehEmpresa ? (
              <dl className="detail-list">
                <dt>Razão social</dt>
                <dd>{usuario.corporate_name}</dd>

                <dt>Nome fantasia</dt>
                <dd>{usuario.trade_name || '—'}</dd>
              </dl>
            ) : (
              <p className="muted">
                Esta conta é de pessoa física. Para reservar em nome de uma empresa, crie uma conta
                do tipo Empresa na tela de cadastro.
              </p>
            )}
          </div>
        </article>
      </section>
    </>
  );
}

export default MinhaConta;