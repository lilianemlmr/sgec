import pg from "pg";

// Cada conexão aberta guarda para quem ela é: a equipe (usuarioId null)
// ou um solicitante (usuarioId = id dele).
const clientes = new Map();
let reconectando = false;

function enviarParaTodos(texto) {
  for (const res of clientes.keys()) {
    res.write(texto);
  }
}

function enviarNotificacao(payload) {
  const { usuario_id: para } = JSON.parse(payload);
  const texto = `event: notificacao\ndata: ${payload}\n\n`;

  for (const [res, usuarioId] of clientes) {
    if ((para ?? null) === usuarioId) {
      res.write(texto);
    }
  }
}

export function adicionarCliente(res, usuarioId = null) {
  clientes.set(res, usuarioId);
  res.on("close", () => clientes.delete(res));
}

function agendarReconexao() {
  if (reconectando) return;
  reconectando = true;
  console.error("Conexão de notificações caiu; tentando de novo em 5 s");
  setTimeout(() => {
    reconectando = false;
    iniciarOuvinte();
  }, 5000);
}

export async function iniciarOuvinte() {
  const client = new pg.Client({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  client.on("notification", (mensagem) => {
    enviarNotificacao(mensagem.payload);
  });
  client.on("error", agendarReconexao);
  client.on("end", agendarReconexao);

  try {
    await client.connect();
    await client.query("LISTEN reservas");
  } catch {
    agendarReconexao();
  }
}

setInterval(() => enviarParaTodos(": ping\n\n"), 25000);