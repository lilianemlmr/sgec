import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../db.js";
import { authenticate } from "../middlewares/auth.js";

const router = Router();

router.post("/register", async (req, res) => {
  const { name, email, password, cpf_cnpj } = req.body;

  if (!name || !email || !password || !cpf_cnpj) {
    return res.status(400).json({ error: "Nome, e-mail, senha e CPF/CNPJ são obrigatórios" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const document = cpf_cnpj.replace(/\D/g, "");

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, cpf_cnpj)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, cpf_cnpj, created_at`,
      [name, email, passwordHash, document]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "E-mail ou CPF/CNPJ já cadastrado" });
    }
    if (error.code === "23514") {
      return res.status(422).json({ error: "E-mail ou CPF/CNPJ inválido" });
    }
    console.error(error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "E-mail e senha são obrigatórios" });
  }

  try {
    const result = await pool.query(
      "SELECT id, name, email, role, password_hash FROM users WHERE lower(email) = lower($1)",
      [email]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "E-mail ou senha inválidos" });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

router.get("/me", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, role, cpf_cnpj, company_id, created_at FROM users WHERE id = $1",
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});

export default router;