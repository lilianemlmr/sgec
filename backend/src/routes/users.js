import { Router } from "express";
import pool from "../db.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

const ROLES = ["ADMIN", "CLIENT", "RECEPTION"];

// Lista de usuários com a empresa e o resumo das reservas.
// Filtros opcionais: ?role=CLIENT&company_id=1
router.get("/", async (req, res) => {
  const { role, company_id } = req.query;

  if (role && !ROLES.includes(role)) {
    return res.status(400).json({ error: "role deve ser ADMIN, CLIENT ou RECEPTION" });
  }

  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.cpf_cnpj, u.created_at,
              u.company_id, c.corporate_name, c.trade_name,
              COUNT(b.id)::int                                      AS total_reservas,
              COUNT(b.id) FILTER (WHERE b.status = 'PENDING')::int  AS pendentes,
              COUNT(b.id) FILTER (WHERE b.status = 'APPROVED')::int AS aprovadas
       FROM users u
       LEFT JOIN companies c ON c.id = u.company_id
       LEFT JOIN bookings  b ON b.user_id = u.id
       WHERE ($1::text IS NULL OR u.role = $1)
         AND ($2::int  IS NULL OR u.company_id = $2)
       GROUP BY u.id, c.id
       ORDER BY u.name`,
      [role ?? null, company_id ?? null]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

// Um usuário, com a empresa (quando houver).
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.cpf_cnpj, u.created_at,
              u.company_id, c.corporate_name, c.trade_name, c.cnpj, c.phone
       FROM users u
       LEFT JOIN companies c ON c.id = u.company_id
       WHERE u.id = $1`,
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

export default router;
