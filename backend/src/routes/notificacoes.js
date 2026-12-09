import { Router } from "express";
import pool from "../db.js";
import { authenticate, authenticateStream, authorize } from "../middlewares/auth.js";
import { adicionarCliente } from "../services/notificacoes.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.get("/stream", authenticateStream, authorize("ADMIN"), (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");
  adicionarCliente(res);
});

router.use(authenticate, authorize("ADMIN"));

router.get("/", async (req, res) => {
  const lidas = req.query.lidas === "true" ? true : req.query.lidas === "false" ? false : null;

  try {
    const result = await pool.query(
      `SELECT n.id, n.tipo, n.reserva_id, s.name AS espaco, u.name AS solicitante,
              b.start_datetime AS inicio, n.mensagem, n.criada_em, n.lida
       FROM notificacoes n
       JOIN bookings b ON b.id = n.reserva_id
       JOIN spaces s ON s.id = b.space_id
       JOIN users u ON u.id = b.user_id
       WHERE n.usuario_id IS NULL
         AND ($1::boolean IS NULL OR n.lida = $1)
       ORDER BY n.criada_em DESC
       LIMIT 50`,
      [lidas]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.patch("/:id/lida", async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE notificacoes SET lida = true WHERE id = $1 AND usuario_id IS NULL RETURNING *",
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Notificação não encontrada" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

export default router;