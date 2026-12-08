const FUNCTION_ERRORS = {
  SG001: 409,
  SG002: 422,
  SG003: 422,
  SG004: 422,
  SG005: 404,
  SG006: 403,
  SG007: 409,
  SG008: 400,
  SG009: 422,
  SG010: 422,
};

const CONSTRAINT_ERRORS = {
  "23505": [409, "Registro duplicado"],
  "23514": [422, "Dados inválidos"],
  "23P01": [409, "Já existe reserva nesse horário"],
  "23503": [422, "Registro relacionado não encontrado"],
  "22P02": [400, "Valor em formato inválido"],
  "22007": [400, "Data ou hora em formato inválido"],
  "22008": [400, "Data ou hora fora do intervalo válido"],
};

export function handleDbError(res, error) {
  if (FUNCTION_ERRORS[error.code]) {
    return res.status(FUNCTION_ERRORS[error.code]).json({ error: error.message });
  }

  const known = CONSTRAINT_ERRORS[error.code];
  if (known) {
    return res.status(known[0]).json({ error: known[1] });
  }

  console.error(error);
  return res.status(500).json({ error: "Erro interno do servidor" });
}