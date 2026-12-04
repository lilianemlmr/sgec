# SGEC — Painel administrativo (frontend-admin)

Painel do gestor do Sistema de Gestão de Espaços Compartilhados. Feito em Next.js 16 + React 19 + TypeScript. Ele consome a API da pasta `backend`.

## Como rodar

1. Suba o banco (`database/README.md`) e a API (`backend/README.md`). A API roda em `http://localhost:3000`.
2. Nesta pasta:

```bash
cp .env.example .env.local   # só se a API estiver em outro endereço
npm install
npm run dev
```

3. Abra **http://localhost:3001** (o painel usa a porta 3001 porque a 3000 é da API).
4. Entre com um usuário ADMIN. Nos dados de teste: `gestor@sgec.local` / `senha123`.

Antes de entregar, rode `npm run lint` e `npm run build`.

## Telas

| Rota | O que faz |
|---|---|
| `/login` | Login (só perfil ADMIN entra) |
| `/` | Visão geral: pendentes, próximas reservas, reservas de hoje, ocupação do mês |
| `/admin/aprovacoes` | Fila de aprovação: aprovar, recusar com justificativa, histórico, aprovar em lote |
| `/admin/reservas` | Todas as reservas com filtros, detalhes, histórico, cancelamento e exportação CSV |
| `/admin/agenda` | Agenda semanal por espaço (disponibilidade + reservas) e criação de reserva interna |
| `/admin/espacos` | Cadastro de espaços, ativar/desativar, equipamentos e janelas de disponibilidade |
| `/admin/solicitantes` | Solicitantes (e-mail, CPF/CNPJ, totais), empresas com dados cadastrais e equipe (admin/recepção) |
| `/admin/relatorios` | Ocupação, uso por mês, horários de pico, perfil dos solicitantes, CSV e impressão |

## Organização do código

```
app/
  login/page.tsx            tela de login
  (painel)/layout.tsx       exige login de ADMIN e desenha menu + topo (AdminShell)
  (painel)/page.tsx         visão geral
  (painel)/admin/*/         uma pasta por tela
  globals.css               visual do painel (botões, tabelas, modais, etc.)
components/
  AdminShell.tsx            menu lateral, topo, avisos (toast), contador de pendentes
  ui.tsx                    Modal, StatusBadge, Alert, ChipGroup, SearchInput, estados de carregando/erro/vazio
  Icon.tsx                  ícones
lib/
  api.ts                    api<T>(rota, { method, body }): chama a API com o token
  useApi.ts                 hook para buscar dados (data, error, loading, reload)
  format.ts                 datas no fuso de São Paulo, rótulos em português
  session.ts                token salvo no navegador
  types.ts                  formato das respostas da API
```

O token do login fica no `localStorage`. Quando a API responde 401 (token vencido), o painel volta para o login.
