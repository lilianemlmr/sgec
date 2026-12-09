import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool, { withTransaction } from "../db.js";
import { authenticate } from "../middlewares/auth.js";
import { handleDbError } from "../utils/handleDbError.js";

const router = Router();

const onlyDigits = (value) => (value ? String(value).replace(/\D/g, "") : null);

router.post("/register", async (req, res) => {
  const { name, email, password, cpf_cnpj } = req.body;

  if (!name || !email || !password || !cpf_cnpj) {
    return res.status(400).json({ error: "Nome, e-mail, senha e CPF/CNPJ são obrigatórios" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, cpf_cnpj)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, cpf_cnpj, created_at`,
      [name, email, passwordHash, onlyDigits(cpf_cnpj)]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.post("/register-company", async (req, res) => {
  const { name, email, password, company } = req.body;

  if (!name || !email || !password || !company) {
    return res.status(400).json({ error: "Nome, e-mail, senha e dados da empresa são obrigatórios" });
  }

  const { corporate_name, trade_name, cnpj, phone, legal_rep_name, legal_rep_cpf } = company;

  if (!corporate_name || !cnpj || !legal_rep_name || !legal_rep_cpf) {
    return res.status(400).json({
      error: "Razão social, CNPJ, nome e CPF do responsável legal são obrigatórios",
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const cleanCnpj = onlyDigits(cnpj);

    const created = await withTransaction(async (client) => {
      const companyResult = await client.query(
        `INSERT INTO companies (corporate_name, trade_name, cnpj, phone, legal_rep_name, legal_rep_cpf)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [corporate_name, trade_name ?? null, cleanCnpj, phone ?? null, legal_rep_name, onlyDigits(legal_rep_cpf)]
      );

      const userResult = await client.query(
        `INSERT INTO users (name, email, password_hash, cpf_cnpj, company_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, role, cpf_cnpj, company_id, created_at`,
        [name, email, passwordHash, cleanCnpj, companyResult.rows[0].id]
      );

      return { company: companyResult.rows[0], user: userResult.rows[0] };
    });

    res.status(201).json(created);
  } catch (error) {
    handleDbError(res, error);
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
    handleDbError(res, error);
  }
});

router.get("/me", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.cpf_cnpj, u.created_at,
              c.id AS company_id, c.corporate_name, c.trade_name
       FROM users u
       LEFT JOIN companies c ON c.id = u.company_id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    handleDbError(res, error);
  }
});

router.put("/me", authenticate, async (req, res) => {
  const { name, email, current_password, new_password } = req.body;

  if (!name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: "Nome e e-mail são obrigatórios" });
  }

  if (new_password && new_password.length < 6) {
    return res.status(400).json({ error: "A nova senha precisa ter pelo menos 6 caracteres" });
  }

  try {
    const atual = await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.user.id]);

    if (!atual.rows[0]) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    let passwordHash = atual.rows[0].password_hash;

    if (new_password) {
      const senhaConfere = await bcrypt.compare(current_password || "", passwordHash);

      if (!senhaConfere) {
        return res.status(400).json({ error: "Senha atual incorreta" });
      }

      passwordHash = await bcrypt.hash(new_password, 10);
    }

    const result = await pool.query(
      `UPDATE users
       SET name = $1, email = $2, password_hash = $3
       WHERE id = $4
       RETURNING id, name, email, role, cpf_cnpj, company_id`,
      [name.trim(), email.trim(), passwordHash, req.user.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Este e-mail já está em uso" });
    }
    handleDbError(res, error);
  }
});

export default router;
