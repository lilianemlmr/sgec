import { Router } from "express";
import pool from "../db.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

// Lista de empresas com o número de usuários e de reservas.
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.corporate_name, c.trade_name, c.cnpj, c.phone,
              c.legal_rep_name, c.legal_rep_cpf, c.created_at,
              COUNT(DISTINCT u.id)::int                                      AS total_usuarios,
              COUNT(b.id)::int                                               AS total_reservas,
              COUNT(b.id) FILTER (WHERE b.status = 'APPROVED')::int          AS aprovadas
       FROM companies c
       LEFT JOIN users    u ON u.company_id = c.id
       LEFT JOIN bookings b ON b.user_id = u.id
       GROUP BY c.id
       ORDER BY COALESCE(c.trade_name, c.corporate_name)`
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

// Uma empresa, com a lista dos usuários dela.
router.get("/:id", async (req, res) => {
  try {
    const company = await pool.query("SELECT * FROM companies WHERE id = $1", [req.params.id]);

    if (!company.rows[0]) {
      return res.status(404).json({ error: "Empresa não encontrada" });
    }

    const users = await pool.query(
      `SELECT id, name, email, role, cpf_cnpj, created_at
       FROM users
       WHERE company_id = $1
       ORDER BY name`,
      [req.params.id]
    );

    res.json({ ...company.rows[0], users: users.rows });
  } catch (error) {
    handleDbError(res, error);
  }
});

export default router;
