import { Router } from "express";
import pool from "../db.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/", async (req, res) => {
  const { start, end } = req.query;

  if (!start || !end) {
    return res.status(400).json({ error: "Informe start e end (ex.: 2026-12-01)" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");

    const occupancy = await client.query("SELECT * FROM fn_taxa_ocupacao($1, $2)", [start, end]);
    const usage = await client.query("SELECT * FROM vw_horas_uso_mensal ORDER BY mes, space_name");
    const peakHours = await client.query("SELECT * FROM vw_horarios_pico ORDER BY reservas DESC LIMIT 10");
    const requesters = await client.query("SELECT * FROM vw_perfil_solicitantes ORDER BY total_reservas DESC");

    await client.query("COMMIT");

    res.json({
      occupancy: occupancy.rows,
      usage: usage.rows,
      peakHours: peakHours.rows,
      requesters: requesters.rows,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    handleDbError(res, error);
  } finally {
    client.release();
  }
});

export default router;