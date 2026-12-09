import { Router } from "express";
import pool from "../db.js";
import { authenticate, authenticateStream } from "../middlewares/auth.js";
import { adicionarCliente } from "../services/notificacoes.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

router.get("/stream", authenticateStream, (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");
  adicionarCliente(res, req.user.id);
});

router.use(authenticate);

router.get("/", async (req, res) => {
  const lidas = req.query.lidas === "true" ? true : req.query.lidas === "false" ? false : null;

  try {
    const result = await pool.query(
      `SELECT n.id, n.tipo, n.reserva_id, s.name AS espaco, b.start_datetime AS inicio,
              n.mensagem, n.criada_em, n.lida
       FROM notificacoes n
       JOIN bookings b ON b.id = n.reserva_id
       JOIN spaces s ON s.id = b.space_id
       WHERE n.usuario_id = $1
         AND ($2::boolean IS NULL OR n.lida = $2)
       ORDER BY n.criada_em DESC
       LIMIT 50`,
      [req.user.id, lidas]
    );
    res.json(result.rows);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.patch("/:id/lida", async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE notificacoes SET lida = true WHERE id = $1 AND usuario_id = $2 RETURNING *",
      [req.params.id, req.user.id]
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
