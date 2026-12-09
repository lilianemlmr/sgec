import express from "express";
import cors from "cors";
import pool from "./db.js";
import authRoutes from "./routes/auth.js";
import spaceRoutes from "./routes/spaces.js";
import bookingRoutes from "./routes/bookings.js";
import reportRoutes from "./routes/reports.js";
import userRoutes from "./routes/users.js";
import companyRoutes from "./routes/companies.js";
import notificacaoRoutes from "./routes/notificacoes.js";
import minhasNotificacoesRoutes from "./routes/minhasNotificacoes.js";
import { iniciarOuvinte } from "./services/notificacoes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/spaces", spaceRoutes);
app.use("/bookings", bookingRoutes);
app.use("/reports", reportRoutes);
app.use("/users", userRoutes);
app.use("/companies", companyRoutes);
app.use("/admin/notificacoes", notificacaoRoutes);
app.use("/notificacoes", minhasNotificacoesRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/health/db", async (req, res) => {
  const resultado = await pool.query("SELECT NOW()");
  res.json(resultado.rows[0]);
});

app.listen(process.env.PORT, () => {
  console.log("Servidor rodando");
  iniciarOuvinte();
});