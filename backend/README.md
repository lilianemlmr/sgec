-# SGEC — API (back-end)

API REST do Sistema de Gestão de Espaços Compartilhados (SGEC), feita em Node.js com Express e PostgreSQL.

## Como rodar

1. Crie o banco seguindo `database/README.md`.
2. Na pasta `backend`, copie o `.env.example` para `.env` e preencha a senha do PostgreSQL e o `JWT_SECRET`.
3. Instale e rode:

```bash
npm install
npm run dev
```

A API sobe em `http://localhost:3000`.

Usuários de teste (senha `senha123`):

| E-mail | Perfil |
|---|---|
| `gestor@sgec.local` | ADMIN |
| `recepcao@sgec.local` | RECEPTION |
| `ana@exemplo.com` | CLIENT (pessoa física) |
| `bruno@alfatech.com` | CLIENT (empresa) |

## Convenções

- Corpo das requisições e respostas em **JSON**.
- Rotas protegidas exigem o header `Authorization: Bearer <token>`. O token vem do `POST /auth/login` e vale 8 horas.
- **Datas e horas** em ISO 8601 **com fuso**: `2026-12-18T16:00:00-03:00`. As respostas vêm em UTC (`...Z`); converta para exibir.
- **CPF/CNPJ** podem ser enviados com ou sem máscara; a API guarda só os dígitos.
- Erros sempre vêm como `{ "error": "mensagem" }`.

| Status | Quando |
|---|---|
| 400 | Faltou campo obrigatório ou formato inválido |
| 401 | Sem token, token inválido ou login incorreto |
| 403 | Perfil sem permissão para a ação |
| 404 | Registro não encontrado |
| 409 | Duplicado ou conflito de horário |
| 422 | Regra de negócio violada (fora da disponibilidade, horário no passado, CPF inválido...) |

## Rotas

Legenda: 🔓 pública · 🔐 qualquer usuário logado · 👑 só ADMIN

### Autenticação — `/auth`

| Método | Rota | Acesso | Corpo | Resposta |
|---|---|---|---|---|
| POST | `/auth/register` | 🔓 | `{ name, email, password, cpf_cnpj }` | Usuário criado (201) |
| POST | `/auth/register-company` | 🔓 | `{ name, email, password, company: { corporate_name, trade_name, cnpj, phone, legal_rep_name, legal_rep_cpf } }` | `{ company, user }` (201) |
| POST | `/auth/login` | 🔓 | `{ email, password }` | `{ token, user: { id, name, email, role } }` |
| GET | `/auth/me` | 🔐 | — | Usuário logado, com dados da empresa quando houver |

### Espaços — `/spaces`

| Método | Rota | Acesso | Corpo / parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/spaces` | 🔐 | `?all=true` (ADMIN) inclui inativos | Lista de espaços ativos com `equipamentos` (`id`, `name`, `quantity`) |
| GET | `/spaces/:id` | 🔐 | — | Espaço com `equipamentos` (com `id`) e `availability`. ADMIN também vê espaços desativados |
| GET | `/spaces/:id/schedule` | 🔐 | `?from=2026-12-01&to=2026-12-31` | Horários ocupados: `{ booking_id, start_datetime, end_datetime, status }` |
| POST | `/spaces` | 👑 | `{ name, type, capacity, description, terms_of_use }` | Espaço criado (201) |
| PUT | `/spaces/:id` | 👑 | Qualquer campo de espaço, incluindo `is_active` | Espaço atualizado |
| DELETE | `/spaces/:id` | 👑 | — | Desativa o espaço (204) |
| POST | `/spaces/:id/equipment` | 👑 | `{ name, quantity, notes }` | Equipamento criado (201) |
| DELETE | `/spaces/:id/equipment/:equipmentId` | 👑 | — | 204 |
| POST | `/spaces/:id/availability` | 👑 | `{ day_of_week, start_time, end_time, is_external_allowed }` | Janela criada (201) |
| DELETE | `/spaces/:id/availability/:availabilityId` | 👑 | — | 204 |

- `type`: `COWORKING`, `LAB` ou `MEETING_ROOM`.
- `day_of_week`: `0` = domingo ... `6` = sábado. Horas no formato `"08:00"`.
- **Agenda:** para montar o calendário, combine as janelas de `GET /spaces/:id` (quando o espaço abre) com os horários de `GET /spaces/:id/schedule` (o que já está ocupado). `PENDING` = em análise, `APPROVED` = ocupado.

### Reservas — `/bookings`

| Método | Rota | Acesso | Corpo / parâmetros | Resposta |
|---|---|---|---|---|
| POST | `/bookings` | 🔐 | `{ space_id, start_datetime, end_datetime, notes, equipment: [{ equipment_id, quantity }] }` | Reserva criada com status `PENDING` (201) |
| GET | `/bookings/me` | 🔐 | — | Reservas do usuário logado, com `space_name` e `equipamentos` |
| GET | `/bookings/:id/history` | 🔐 dono ou 👑 | — | Histórico de status da reserva |
| PATCH | `/bookings/:id/cancel` | 🔐 dono ou 👑 | — | Reserva cancelada |
| GET | `/bookings/pending` | 👑 | — | Fila de aprovação, com `equipamentos` |
| GET | `/bookings` | 👑 | `?status=PENDING` (opcional) | Todas as reservas, com `equipamentos` |
| PATCH | `/bookings/:id/approve` | 👑 | — | Reserva aprovada |
| PATCH | `/bookings/:id/reject` | 👑 | `{ reason }` (obrigatório) | Reserva recusada |

- `status`: `PENDING`, `APPROVED`, `REJECTED` ou `CANCELLED`.
- Uma reserva pendente já bloqueia o horário para outras pessoas.
- `equipment` é opcional. Cada item precisa ser um equipamento do próprio espaço, com quantidade até a cadastrada; senão a API responde 422.
- Nas respostas, `equipamentos` vem como `[{ name, quantity }]`.
- Reserva de cliente precisa estar dentro de uma janela liberada para uso externo e começar e terminar no mesmo dia.

### Notificações do admin — `/admin/notificacoes`

| Método | Rota | Acesso | Parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/admin/notificacoes/stream` | 👑 | `?token=<token>` (o `EventSource` não envia header) | Stream SSE com eventos `notificacao` |
| GET | `/admin/notificacoes` | 👑 | `?lidas=false` ou `?lidas=true` (opcional) | Últimas 50 notificações |
| PATCH | `/admin/notificacoes/:id/lida` | 👑 | — | Notificação marcada como lida |

- O banco gera uma notificação quando um solicitante **cria** ou **cancela** uma reserva (ações do próprio ADMIN não geram). A API escuta o canal `reservas` do PostgreSQL com uma conexão própria e repassa cada aviso para os painéis conectados.
- Formato de cada notificação (no stream, em `data`, e na lista):

```json
{
  "id": 42,
  "tipo": "reserva_criada",
  "reserva_id": 118,
  "espaco": "Sala de Reunião A",
  "solicitante": "Ana Autônoma",
  "inicio": "2026-12-10T14:00:00-03:00",
  "mensagem": "Ana Autônoma solicitou Sala de Reunião A para 10/12 às 14:00",
  "criada_em": "2026-12-07T16:32:10-03:00"
}
```

- `tipo`: `reserva_criada` ou `reserva_cancelada`. A lista inclui também `lida`.

### Notificações do solicitante — `/notificacoes`

| Método | Rota | Acesso | Parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/notificacoes/stream` | 🔐 | `?token=<token>` | Stream SSE com eventos `notificacao` só do usuário logado |
| GET | `/notificacoes` | 🔐 | `?lidas=false` ou `?lidas=true` (opcional) | Últimas 50 notificações do usuário |
| PATCH | `/notificacoes/:id/lida` | 🔐 | — | Notificação marcada como lida (404 se não for dele) |

- O banco avisa o dono da reserva quando a equipe **aprova**, **recusa** (com a justificativa na mensagem) ou **cancela** a reserva.
- `tipo`: `reserva_aprovada`, `reserva_recusada` ou `reserva_cancelada`. O formato é o mesmo das notificações do admin, com `usuario_id` do destinatário.
- Exemplo no painel:

```javascript
const stream = new EventSource(`http://localhost:3000/admin/notificacoes/stream?token=${token}`);
stream.addEventListener("notificacao", (evento) => {
  const notificacao = JSON.parse(evento.data);
});
```

### Usuários — `/users`

| Método | Rota | Acesso | Parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/users` | 👑 | `?role=CLIENT` e `?company_id=1` (opcionais) | Usuários com empresa e resumo de reservas (`total_reservas`, `pendentes`, `aprovadas`) |
| GET | `/users/:id` | 👑 | — | Usuário com os dados da empresa |

- A senha (`password_hash`) nunca é devolvida.

### Empresas — `/companies`

| Método | Rota | Acesso | Parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/companies` | 👑 | — | Empresas com `total_usuarios`, `total_reservas` e `aprovadas` |
| GET | `/companies/:id` | 👑 | — | Empresa com a lista `users` |

### Relatórios — `/reports`

| Método | Rota | Acesso | Parâmetros | Resposta |
|---|---|---|---|---|
| GET | `/reports` | 👑 | `?start=2026-12-01&end=2027-01-01` (fim exclusivo) | `{ occupancy, usage, peakHours, requesters }` |

- `occupancy`: horas disponíveis, horas reservadas e taxa de ocupação por espaço no período.
- `usage`: horas de uso aprovadas por espaço e mês.
- `peakHours`: as 10 faixas de horário com mais reservas aprovadas.
- `requesters`: total de reservas por solicitante, separando pessoa física e empresa.

Todas as consultas do relatório rodam numa única transação `REPEATABLE READ READ ONLY`, para que os números sejam consistentes entre si.

## Exemplo de chamada no front

```javascript
const response = await fetch("http://localhost:3000/bookings", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    space_id: 3,
    start_datetime: "2026-12-18T16:00:00-03:00",
    end_datetime: "2026-12-18T17:00:00-03:00",
    notes: "Reunião de equipe",
  }),
});

const data = await response.json();

if (!response.ok) {
  alert(data.error);
}
```