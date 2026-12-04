import { Router } from "express";
import pool from "../db.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.use(authenticate);

// Equipamentos de cada espaço em JSON, com id (o ADMIN precisa do id para excluir).
// Mantém os campos name e quantity da vw_catalogo_espacos.
const EQUIPAMENTOS_SQL = `
  COALESCE(
    (SELECT jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'quantity', e.quantity, 'notes', e.notes)
                      ORDER BY e.name)
     FROM space_equipment e
     WHERE e.space_id = s.id),
    '[]'::jsonb
  ) AS equipamentos`;

router.get("/", async (req, res) => {
  try {
    const showAll = req.query.all === "true" && req.user.role === "ADMIN";
    const result = showAll
      ? await pool.query(`SELECT s.*, ${EQUIPAMENTOS_SQL} FROM spaces s ORDER BY s.name`)
      : await pool.query("SELECT * FROM vw_catalogo_espacos ORDER BY name");
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/:id", async (req, res) => {
  try {
    // ADMIN enxerga também espaços desativados; os demais só os ativos.
    const isAdmin = req.user.role === "ADMIN";
    const space = await pool.query(
      `SELECT s.id, s.name, s.type, s.capacity, s.description, s.terms_of_use, s.is_active,
              ${EQUIPAMENTOS_SQL}
       FROM spaces s
       WHERE s.id = $1 AND ($2 OR s.is_active)`,
      [req.params.id, isAdmin]
    );

    if (!space.rows[0]) {
      return res.status(404).json({ error: "Espaço não encontrado" });
    }

    const availability = await pool.query(
      `SELECT id, day_of_week, start_time, end_time, is_external_allowed
       FROM space_availability
       WHERE space_id = $1
       ORDER BY day_of_week, start_time`,
      [req.params.id]
    );

    res.json({ ...space.rows[0], availability: availability.rows });
  } catch (error) {
    handleDbError(res, error);
  }
});

router.get("/:id/schedule", async (req, res) => {
  const { from, to } = req.query;

  if (!from || !to) {
    return res.status(400).json({ error: "Informe from e to (ex.: 2026-12-01)" });
  }

  try {
    const result = await pool.query(
      `SELECT booking_id, start_datetime, end_datetime, status
       FROM vw_agenda_ocupada
       WHERE space_id = $1 AND start_datetime < $3 AND end_datetime > $2
       ORDER BY start_datetime`,
      [req.params.id, from, to]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.post("/", authorize("ADMIN"), async (req, res) => {
  const { name, type, capacity, description, terms_of_use } = req.body;

  if (!name || !type || !capacity) {
    return res.status(400).json({ error: "Nome, tipo e capacidade são obrigatórios" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO spaces (name, type, capacity, description, terms_of_use)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, type, capacity, description ?? null, terms_of_use ?? null]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.put("/:id", authorize("ADMIN"), async (req, res) => {
  const { name, type, capacity, description, terms_of_use, is_active } = req.body;

  try {
    const result = await pool.query(
      `UPDATE spaces SET
         name = COALESCE($1, name),
         type = COALESCE($2, type),
         capacity = COALESCE($3, capacity),
         description = COALESCE($4, description),
         terms_of_use = COALESCE($5, terms_of_use),
         is_active = COALESCE($6, is_active)
       WHERE id = $7
       RETURNING *`,
      [name, type, capacity, description, terms_of_use, is_active, req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Espaço não encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.delete("/:id", authorize("ADMIN"), async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE spaces SET is_active = false WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Espaço não encontrado" });
    }

    res.status(204).end();
  } catch (error) {
    handleDbError(res, error);
  }
});

router.post("/:id/equipment", authorize("ADMIN"), async (req, res) => {
  const { name, quantity, notes } = req.body;

  if (!name) {
    return res.status(400).json({ error: "Nome do equipamento é obrigatório" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO space_equipment (space_id, name, quantity, notes)
       VALUES ($1, $2, COALESCE($3, 1), $4)
       RETURNING *`,
      [req.params.id, name, quantity, notes ?? null]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.delete("/:id/equipment/:equipmentId", authorize("ADMIN"), async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM space_equipment WHERE id = $1 AND space_id = $2 RETURNING id",
      [req.params.equipmentId, req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Equipamento não encontrado" });
    }

    res.status(204).end();
  } catch (error) {
    handleDbError(res, error);
  }
});

router.post("/:id/availability", authorize("ADMIN"), async (req, res) => {
  const { day_of_week, start_time, end_time, is_external_allowed } = req.body;

  if (day_of_week === undefined || !start_time || !end_time) {
    return res.status(400).json({ error: "Dia da semana, início e fim são obrigatórios" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO space_availability (space_id, day_of_week, start_time, end_time, is_external_allowed)
       VALUES ($1, $2, $3, $4, COALESCE($5, true))
       RETURNING *`,
      [req.params.id, day_of_week, start_time, end_time, is_external_allowed]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.delete("/:id/availability/:availabilityId", authorize("ADMIN"), async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM space_availability WHERE id = $1 AND space_id = $2 RETURNING id",
      [req.params.availabilityId, req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Janela de disponibilidade não encontrada" });
    }

    res.status(204).end();
  } catch (error) {
    handleDbError(res, error);
  }
});

export default router;