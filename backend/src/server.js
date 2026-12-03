import express from "express";
import pool from "./db.js";
import authRoutes from "./routes/auth.js";

const app = express();

app.use(express.json());
app.use("/auth", authRoutes);

app.get("/health",(req, res) => {
    res.json({status:"ok"});
});

app.get("/health/db",async (req, res) => {
    const resultado = await pool.query("SELECT NOW()");
    res.json(resultado.rows[0]);
});

app.listen(process.env.PORT, () => {
    console.log("Servidor rodando");
});



