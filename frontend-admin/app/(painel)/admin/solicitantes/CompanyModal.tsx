"use client";

import { EmptyState, ErrorBlock, LoadingBlock, Modal } from "@/components/ui";
import { formatDate, formatDocument } from "@/lib/format";
import type { CompanyDetail } from "@/lib/types";
import { useApi } from "@/lib/useApi";

/** Modal com os dados cadastrais de uma empresa (GET /companies/:id) e seus usuários. */
export function CompanyModal({ companyId, onClose }: { companyId: number; onClose: () => void }) {
  const { data, error, loading, reload } = useApi<CompanyDetail>(`/companies/${companyId}`);

  return (
    <Modal
      size="lg"
      title={data ? (data.trade_name ?? data.corporate_name) : "Empresa"}
      subtitle={data?.trade_name ? data.corporate_name : undefined}
      onClose={onClose}
      footer={
        <button className="btn btn-secondary" type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {!data && loading && <LoadingBlock label="Carregando empresa..." />}
      {!data && error && <ErrorBlock message={error} onRetry={reload} />}

      {data && (
        <>
          <dl className="detail-list">
            <dt>Razão social</dt>
            <dd>{data.corporate_name}</dd>
            <dt>Nome fantasia</dt>
            <dd>{data.trade_name || "—"}</dd>
            <dt>CNPJ</dt>
            <dd>{formatDocument(data.cnpj)}</dd>
            <dt>Telefone</dt>
            <dd>{data.phone || "—"}</dd>
            <dt>Responsável legal</dt>
            <dd>
              {data.legal_rep_name} · CPF {formatDocument(data.legal_rep_cpf)}
            </dd>
            <dt>Cadastrada em</dt>
            <dd>{formatDate(data.created_at)}</dd>
          </dl>

          <h3 className="panel-kicker">Usuários da empresa</h3>
          {data.users.length === 0 ? (
            <EmptyState icon="users" title="Nenhum usuário vinculado" />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>Documento de login</th>
                    <th>Desde</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="cell-main">{u.name}</td>
                      <td>{u.email}</td>
                      <td>{formatDocument(u.cpf_cnpj)}</td>
                      <td>{formatDate(u.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
