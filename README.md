# SGEC — Sistema de Gestão de Espaços Compartilhados

Sistema web para o agendamento dos espaços da **ABADEUS – Centro de Inovação Social**: coworking, laboratórios e salas de reunião. O solicitante (pessoa física ou empresa) escolhe um espaço, vê os horários livres e pede a reserva; a equipe gestora aprova ou recusa, acompanha a agenda e consulta os relatórios de uso.

Projeto Interdisciplinar da 4ª fase de Ciência da Computação da UNESC (2026), nas disciplinas Gerenciamento de Dados II e Desenvolvimento de Aplicações II.

## Equipe

| Integrante | Parte |
|---|---|
| Izaquiel Jerônimo da Silva Filho | Banco de dados |
| Liliane de Melo Morona | API (back-end) |
| João Victor Nascimento | Site do solicitante |
| Alex Alessio Bettiol | Painel administrativo |

Professores: André Faria Ruaro e Allan Farias Fávaro.

## Funcionalidades

**Solicitante**
- Cadastro como pessoa física (CPF) ou empresa (CNPJ e responsável legal)
- Catálogo de espaços com capacidade, equipamentos e termos de uso
- Agenda de cada espaço com os horários livres e pedido de reserva, com equipamentos opcionais
- Acompanhamento das reservas, histórico de status e cancelamento
- Notificações em tempo real quando a reserva é aprovada, recusada ou cancelada pela equipe
- Edição dos dados da conta e troca de senha

**Equipe gestora**
- Visão geral com pendências, próximas reservas e ocupação do mês
- Fila de aprovação, com recusa sempre justificada e aprovação em lote
- Lista de reservas com filtros e exportação em CSV
- Agenda semanal por espaço e reservas de uso interno
- Cadastro de espaços, equipamentos e horários de funcionamento
- Solicitantes por pessoa e por empresa
- Relatórios de ocupação, uso por mês e horários de pico
- Notificações em tempo real quando um solicitante cria ou cancela uma reserva

**Regras garantidas pelo banco**
- Dois pedidos ativos não podem ocupar o mesmo espaço no mesmo horário, mesmo chegando ao mesmo tempo
- Reserva só dentro do horário de funcionamento do espaço
- Validação de CPF e CNPJ
- Histórico de mudanças de status que não pode ser alterado

## Tecnologias

| Parte | Pasta | Tecnologias |
|---|---|---|
| Banco de dados | [`database`](database/README.md) | PostgreSQL, SQL, PL/pgSQL, btree_gist, triggers, LISTEN/NOTIFY |
| API | [`backend`](backend/README.md) | Node.js, Express, pg, JWT, bcrypt, Server-Sent Events |
| Site do solicitante | [`frontend`](frontend) | React, Vite, JavaScript, CSS |
| Painel administrativo | [`frontend-admin`](frontend-admin/README.md) | Next.js, React, TypeScript, CSS |

## Como rodar

Precisa ter o **PostgreSQL** (14 ou mais novo) e o **Node.js** instalados. Cada parte roda num terminal separado.

**1. Banco de dados**

```bash
cd database
createdb -U postgres sgec
psql -U postgres -d sgec -v ON_ERROR_STOP=1 -f 00_run_all.sql
```

Isso cria as tabelas, as regras e os dados de teste. Quem já tem o banco de uma versão anterior pode rodar só o `09_atualizar_banco.sql`, que mantém os dados. Detalhes no [README do banco](database/README.md).

> No Windows, se o PowerShell não reconhecer o `psql`, crie um atalho antes:
> `$psqlPath = (Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter psql.exe | Select-Object -First 1).FullName; Set-Alias psql $psqlPath`

**2. API** — `http://localhost:3000`

```bash
cd backend
cp .env.example .env    # preencha DB_PASSWORD e JWT_SECRET
npm install
npm run dev
```

**3. Site do solicitante** — `http://localhost:5173`

```bash
cd frontend
npm install
npm run dev
```

**4. Painel administrativo** — `http://localhost:3001`

```bash
cd frontend-admin
npm install
npm run dev
```

## Usuários de teste

Senha de todos: `senha123`

| E-mail | Perfil | Onde entra |
|---|---|---|
| `gestor@sgec.local` | Administrador | Painel administrativo |
| `recepcao@sgec.local` | Recepção | Só pela API (não cria reservas) |
| `ana@exemplo.com` | Solicitante pessoa física | Site do solicitante |
| `paulo@exemplo.com` | Solicitante pessoa física | Site do solicitante |
| `bruno@alfatech.com` | Solicitante de empresa (Alfa Tech) | Site do solicitante |
| `carla@betalab.com` | Solicitante de empresa (Beta Lab) | Site do solicitante |

## Testes

```bash
cd database
psql -U postgres -d sgec -v ON_ERROR_STOP=1 -f 07_testes.sql   # 60 testes das regras do banco
```

O `08_teste_concorrencia.sh` simula duas pessoas pedindo o mesmo horário ao mesmo tempo (precisa de bash).