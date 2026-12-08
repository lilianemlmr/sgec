import { Router } from "express";
import pool, { withTransaction } from "../db.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.use(authenticate);

async function runBookingFunction(res, sql, params) {
  try {
    const booking = await withTransaction(async (client) => {
      const result = await client.query(sql, params);
      return result.rows[0];
    });
    res.json(booking);
  } catch (error) {
    handleDbError(res, error);
  }
}

router.post("/", authorize("CLIENT", "ADMIN"), async (req, res) => {
  const { space_id, start_datetime, end_datetime, notes, equipment = [] } = req.body;

  if (!space_id || !start_datetime || !end_datetime) {
    return res.status(400).json({ error: "Espaço, início e fim são obrigatórios" });
  }

  if (!Array.isArray(equipment)) {
    return res.status(400).json({ error: "Equipamentos devem ser uma lista" });
  }

  try {
    const booking = await withTransaction(async (client) => {
      const result = await client.query(
        "SELECT * FROM criar_reserva($1, $2, $3, $4, $5, $6)",
        [req.user.id, space_id, start_datetime, end_datetime, notes ?? null, JSON.stringify(equipment)]
      );
      return result.rows[0];
    });
    res.status(201).json(booking);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/me", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, s.name AS space_name, s.type AS space_type,
              fn_equipamentos_reserva(b.id) AS equipamentos
       FROM bookings b
       JOIN spaces s ON s.id = b.space_id
       WHERE b.user_id = $1
       ORDER BY b.start_datetime DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/pending", authorize("ADMIN"), async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM vw_fila_aprovacao");
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/", authorize("ADMIN"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, s.name AS space_name, u.name AS user_name,
              fn_equipamentos_reserva(b.id) AS equipamentos
       FROM bookings b
       JOIN spaces s ON s.id = b.space_id
       JOIN users u ON u.id = b.user_id
       WHERE ($1::text IS NULL OR b.status = $1)
       ORDER BY b.start_datetime DESC`,
      [req.query.status ?? null]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/:id/history", async (req, res) => {
  try {
    const booking = await pool.query("SELECT user_id FROM bookings WHERE id = $1", [req.params.id]);

    if (!booking.rows[0]) {
      return res.status(404).json({ error: "Reserva não encontrada" });
    }

    if (booking.rows[0].user_id !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({ error: "Acesso negado" });
    }

    const result = await pool.query(
      `SELECT h.old_status, h.new_status, h.reason, h.changed_at, u.name AS changed_by
       FROM booking_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.booking_id = $1
       ORDER BY h.changed_at`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.patch("/:id/cancel", (req, res) =>
  runBookingFunction(res, "SELECT * FROM cancelar_reserva($1, $2)", [req.params.id, req.user.id])
);

router.patch("/:id/approve", authorize("ADMIN"), (req, res) =>
  runBookingFunction(res, "SELECT * FROM aprovar_reserva($1, $2)", [req.params.id, req.user.id])
);

router.patch("/:id/reject", authorize("ADMIN"), (req, res) =>
  runBookingFunction(res, "SELECT * FROM recusar_reserva($1, $2, $3)", [
    req.params.id,
    req.user.id,
    req.body.reason ?? null,
  ])
);

export default router;