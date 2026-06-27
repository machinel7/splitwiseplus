# SplitWise++ 💸

Plataforma completa de divisão de despesas em grupo com algoritmo de minimização de transações e atualizações em tempo real.

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | Next.js 14, TypeScript, TailwindCSS, Recharts |
| Backend | NestJS, TypeScript, Prisma ORM |
| Banco | PostgreSQL |
| Tempo real | Socket.io |
| Auth | JWT (access + refresh token) |
| PDF | pdfkit |
| Infra | Docker, docker-compose |

---

## Rodando localmente

### Pré-requisitos
- Node.js 20+
- Docker e Docker Compose

### 1. Clone e instale as dependências

```bash
git clone https://github.com/seu-usuario/splitwise-plus.git
cd splitwise-plus
npm install
```

### 2. Configure as variáveis de ambiente

```bash
# Backend
cp apps/api/.env.example apps/api/.env

# Frontend
cp apps/web/.env.example apps/web/.env.local
```

Edite `apps/api/.env` com os valores adequados.

### 3. Suba o banco de dados

```bash
docker-compose up postgres -d
```

### 4. Execute as migrations do Prisma

```bash
cd apps/api
npx prisma migrate dev --name init
npx prisma generate
cd ../..
```

### 5. Rode o projeto completo

```bash
npm run dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001/api
- Swagger: http://localhost:3001/api/docs

---

## Comandos úteis

```bash
# Visualizar banco de dados no Prisma Studio
npm run db:studio

# Rodar testes do algoritmo de dívidas
cd apps/api && npm test

# Build de produção
npm run build

# Rodar tudo via Docker (backend + postgres)
docker-compose up --build
```

---

## Deploy: Passo a passo

### Passo 1 — GitHub
```bash
git init
git add .
git commit -m "feat: initial commit"
git remote add origin https://github.com/SEU_USUARIO/splitwise-plus.git
git push -u origin main
```

### Passo 2 — Backend no Render.com

1. Acesse [render.com](https://render.com) e crie uma conta
2. Clique em **New → Web Service**
3. Conecte o repositório GitHub
4. Configure:
   - **Root directory**: `apps/api`
   - **Build command**: `npm install && npx prisma generate && npm run build`
   - **Start command**: `npx prisma migrate deploy && node dist/main`
   - **Environment**: Node
5. Adicione as variáveis de ambiente:
   ```
   DATABASE_URL=postgresql://...
   JWT_SECRET=...
   JWT_REFRESH_SECRET=...
   FRONTEND_URL=https://seu-app.vercel.app
   PORT=3001
   ```
6. Crie também um **PostgreSQL** no Render (Free tier) e copie a URL
7. Deploy! ✅

### Passo 3 — Frontend na Vercel

1. Acesse [vercel.com](https://vercel.com)
2. Importe o repositório GitHub
3. Configure:
   - **Framework Preset**: Next.js
   - **Root Directory**: `apps/web`
4. Adicione a variável de ambiente:
   ```
   NEXT_PUBLIC_API_URL=https://sua-api.onrender.com
   ```
5. Deploy! ✅

---

## Arquitetura do algoritmo de dívidas

O algoritmo é implementado em `apps/api/src/modules/debts/debts.service.ts`.

### Greedy — O(n log n)
Para grupos com mais de 8 pessoas. Gera no máximo **n-1** transações.

### Exact (Backtracking) — O(n!)
Para grupos com ≤ 8 pessoas. Encontra o **número mínimo global** de transações.

Ambos recebem os saldos líquidos de cada membro (pagou - deve) e retornam uma lista de `{ de, para, valor }`.

---

## Estrutura de pastas

```
splitwise-plus/
├── apps/
│   ├── api/          # NestJS backend
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── groups/
│   │   │   │   ├── expenses/
│   │   │   │   ├── debts/       ← algoritmo
│   │   │   │   ├── websockets/
│   │   │   │   └── reports/
│   │   │   └── prisma/
│   │   └── prisma/schema.prisma
│   └── web/          # Next.js frontend
│       └── src/
│           ├── app/
│           ├── components/
│           ├── hooks/
│           ├── lib/
│           ├── store/
│           └── types/
└── docker-compose.yml
```

---

## Variáveis de ambiente

### Backend (`apps/api/.env`)

| Variável | Descrição | Exemplo |
|----------|-----------|---------|
| `DATABASE_URL` | URL do PostgreSQL | `postgresql://user:pass@localhost:5432/splitwise` |
| `JWT_SECRET` | Segredo do access token | String aleatória longa |
| `JWT_REFRESH_SECRET` | Segredo do refresh token | Outra string aleatória |
| `JWT_EXPIRATION` | Validade do access token | `15m` |
| `JWT_REFRESH_EXPIRATION` | Validade do refresh token | `7d` |
| `PORT` | Porta do servidor | `3001` |
| `FRONTEND_URL` | URL do frontend (CORS) | `http://localhost:3000` |

### Frontend (`apps/web/.env.local`)

| Variável | Descrição | Exemplo |
|----------|-----------|---------|
| `NEXT_PUBLIC_API_URL` | URL do backend | `http://localhost:3001` |

---

## Licença

MIT
