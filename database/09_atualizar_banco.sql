-- =============================================================================
-- 09_atualizar_banco.sql — Atualiza um banco já criado SEM apagar os dados
--
-- Para quem criou o banco antes destas mudanças:
--   #14 pedido de equipamentos na reserva (tabela booking_equipment)
--   #15 notificações em tempo real para o admin (tabela notificacoes + trigger)
--   notificações para o solicitante (coluna notificacoes.usuario_id e novos tipos)
--
-- Uso (de dentro da pasta database/):
--   psql -d sgec -v ON_ERROR_STOP=1 -f 09_atualizar_banco.sql
--
-- Pode rodar mais de uma vez: o que já existe é mantido. Não roda os seeds.
-- Banco novo não precisa disto: o 00_run_all.sql já cria tudo.
-- =============================================================================

BEGIN;

-- 1) Tabelas novas ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS booking_equipment (
  booking_id    integer NOT NULL REFERENCES bookings(id),
  equipment_id  integer NOT NULL REFERENCES space_equipment(id) ON DELETE CASCADE,
  quantity      integer NOT NULL,
  PRIMARY KEY (booking_id, equipment_id),
  CONSTRAINT ck_booking_equipment_qtd CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS notificacoes (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo        text        NOT NULL,
  reserva_id  integer     NOT NULL REFERENCES bookings(id),
  mensagem    text        NOT NULL,
  criada_em   timestamptz NOT NULL DEFAULT now(),
  lida        boolean     NOT NULL DEFAULT false,
  CONSTRAINT ck_notificacoes_tipo CHECK (tipo IN ('reserva_criada', 'reserva_cancelada'))
);
CREATE INDEX IF NOT EXISTS ix_notificacoes_nao_lidas ON notificacoes (criada_em DESC) WHERE NOT lida;

ALTER TABLE notificacoes ADD COLUMN IF NOT EXISTS usuario_id integer REFERENCES users(id);
ALTER TABLE notificacoes DROP CONSTRAINT IF EXISTS ck_notificacoes_tipo;
ALTER TABLE notificacoes ADD CONSTRAINT ck_notificacoes_tipo CHECK (
  tipo IN ('reserva_criada', 'reserva_cancelada', 'reserva_aprovada', 'reserva_recusada')
);
CREATE INDEX IF NOT EXISTS ix_notificacoes_usuario ON notificacoes (usuario_id, criada_em DESC);

-- 2) Views ---------------------------------------------------------------------
-- vw_fila_aprovacao ganhou a coluna "equipamentos" no meio; o CREATE OR REPLACE
-- não aceita isso, então ela é apagada e criada de novo pelo 03_views.sql.
DROP VIEW IF EXISTS vw_fila_aprovacao;

-- 3) Triggers, views e funções na versão atual (todos podem rodar de novo) -----
\i 02_triggers.sql
\i 03_views.sql
\i 04_funcoes_reserva.sql
\i 05_relatorios.sql

COMMIT;

\echo '--- Banco atualizado (dados mantidos) ---'
