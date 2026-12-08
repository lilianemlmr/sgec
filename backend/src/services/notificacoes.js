import pg from "pg";

const clientes = new Set();
let reconectando = false;

function enviarParaTodos(texto) {
  for (const res of clientes) {
    res.write(texto);
  }
}

export function adicionarCliente(res) {
  clientes.add(res);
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
    enviarParaTodos(`event: notificacao\ndata: ${mensagem.payload}\n\n`);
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