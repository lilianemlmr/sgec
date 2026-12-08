-- =============================================================================
-- 02_triggers.sql — Triggers do SGEC
--   1) updated_at automático em bookings
--   2) validação de transição de status
--   3) histórico de status (auditoria)
--   4) histórico imutável (sem UPDATE/DELETE)
--   5) notificações ao admin (tabela notificacoes + pg_notify no canal 'reservas')
-- Códigos de erro próprios (SQLSTATE) usados no projeto — ver README:
--   SG001 transição inválida | SG002 fora da disponibilidade | SG003 espaço inativo
--   SG004 horário no passado | SG005 reserva não encontrada | SG006 sem permissão
--   SG007 conflito de horário | SG008 justificativa obrigatória
--   SG009 equipamento de outro espaço | SG010 quantidade de equipamento inválida
-- =============================================================================

-- 1) updated_at ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- 2) Transições permitidas ----------------------------------------------------
--    PENDING  → APPROVED | REJECTED | CANCELLED
--    APPROVED → CANCELLED
--    REJECTED e CANCELLED são finais.
CREATE OR REPLACE FUNCTION fn_bookings_valida_transicao() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF (OLD.status = 'PENDING'  AND NEW.status IN ('APPROVED', 'REJECTED', 'CANCELLED'))
  OR (OLD.status = 'APPROVED' AND NEW.status = 'CANCELLED') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição de status inválida: % -> %', OLD.status, NEW.status
    USING ERRCODE = 'SG001';
END $$;

CREATE OR REPLACE TRIGGER trg_bookings_valida_transicao
  BEFORE UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION fn_bookings_valida_transicao();

-- 3) Histórico de status ------------------------------------------------------
--    Quem fez a mudança vem da variável de sessão app.current_user_id, que o
--    backend (ou as funções de 04_funcoes_reserva.sql) define com set_config()
--    dentro da transação. Se não vier, na criação usamos o dono da reserva.
CREATE OR REPLACE FUNCTION fn_bookings_historico() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_user integer := nullif(current_setting('app.current_user_id', true), '')::integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by)
    VALUES (NEW.id, NULL, NEW.status, COALESCE(v_user, NEW.user_id));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, reason)
    VALUES (NEW.id, OLD.status, NEW.status, v_user,
            CASE WHEN NEW.status = 'REJECTED' THEN NEW.rejection_reason END);
  END IF;
  RETURN NULL;   -- AFTER trigger: o retorno é ignorado
END $$;

CREATE OR REPLACE TRIGGER trg_bookings_historico
  AFTER INSERT OR UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION fn_bookings_historico();

-- 4) Histórico imutável -------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_history_imutavel() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'booking_status_history é somente-inserção (rastreabilidade)'
    USING ERRCODE = 'SG006';
END $$;

CREATE OR REPLACE TRIGGER trg_history_imutavel
  BEFORE UPDATE OR DELETE ON booking_status_history
  FOR EACH ROW EXECUTE FUNCTION fn_history_imutavel();

-- 5) Notificações ao admin ----------------------------------------------------
--    Reserva criada ou cancelada por quem não é ADMIN: grava em notificacoes e
--    avisa no canal 'reservas'. O pg_notify só é entregue depois do COMMIT.
CREATE OR REPLACE FUNCTION fn_bookings_notificar() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_ator     integer := COALESCE(nullif(current_setting('app.current_user_id', true), '')::integer, NEW.user_id);
  v_tipo     text;
  v_espaco   text;
  v_nome     text;
  v_quando   text;
  v_notif    notificacoes%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_tipo := 'reserva_criada';
  ELSIF NEW.status = 'CANCELLED' AND OLD.status <> 'CANCELLED' THEN
    v_tipo := 'reserva_cancelada';
  ELSE
    RETURN NULL;
  END IF;

  IF EXISTS (SELECT 1 FROM users WHERE id = v_ator AND role = 'ADMIN') THEN
    RETURN NULL;
  END IF;

  SELECT name INTO v_espaco FROM spaces WHERE id = NEW.space_id;
  SELECT name INTO v_nome   FROM users  WHERE id = NEW.user_id;
  v_quando := to_char(NEW.start_datetime AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI');

  INSERT INTO notificacoes (tipo, reserva_id, mensagem)
  VALUES (v_tipo, NEW.id,
          CASE v_tipo
            WHEN 'reserva_criada' THEN format('%s solicitou %s para %s', v_nome, v_espaco, v_quando)
            ELSE format('%s cancelou a reserva de %s em %s', v_nome, v_espaco, v_quando)
          END)
  RETURNING * INTO v_notif;

  PERFORM pg_notify('reservas', json_build_object(
    'id',          v_notif.id,
    'tipo',        v_notif.tipo,
    'reserva_id',  v_notif.reserva_id,
    'espaco',      v_espaco,
    'solicitante', v_nome,
    'inicio',      NEW.start_datetime,
    'mensagem',    v_notif.mensagem,
    'criada_em',   v_notif.criada_em
  )::text);

  RETURN NULL;
END $$;

CREATE OR REPLACE TRIGGER trg_bookings_notificar
  AFTER INSERT OR UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION fn_bookings_notificar();