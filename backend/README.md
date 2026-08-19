# Nodar Market API

On Windows, if `npm` is not available in the current terminal PATH, use `C:\\Program Files\\nodejs\\npm.cmd`.

Backend foundation for the Nodar football club market.

## Prerequisites

- Node.js 20 LTS or newer
- PostgreSQL 15 or newer

## Setup

```powershell
Copy-Item .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

Health check:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

Current prototype endpoints:

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/wallet`
- `POST /api/wallet/deposit`
- `GET /api/clubs`
- `GET /api/orders`
- `POST /api/orders`
- `POST /api/events/preview` (admin token required)

The API currently keeps runtime data in memory. PostgreSQL persistence, real wallet custody, live football provider integration, and production authorization must be completed before handling real funds.
