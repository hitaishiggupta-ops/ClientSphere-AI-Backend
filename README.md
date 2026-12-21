# ClientSphere AI — Backend API

**Backend-only** enterprise Client Management & AI Operations platform built with **Node.js, Express, Sequelize ORM (SQLite & MySQL 8), JWT + `token_version` Auth, Zod Validation, Socket.IO, IST Cron Jobs, Nodemailer, Swagger, and optional Google Gemini AI**.

---

## Tech Stack

- **Runtime & Framework**: Node.js 20+, Express 4
- **ORM & Databases**: Sequelize 6 (`sqlite3` for zero-config local dev/test, `mysql2` for MySQL 8 production/Docker)
- **Auth & Security**: `jsonwebtoken` (15m access + 7d refresh with `token_version` revocation), `bcryptjs`, `helmet`, `cors`, `express-rate-limit` (20 login attempts / 15 min), `zod` validation, `multer` (10 MB allowlist)
- **Timezones & Scheduling**: `luxon` (IANA timezone conversions & UTC slot intersection), `node-cron` (5 `Asia/Kolkata` IST jobs)
- **Real-Time & Notifications**: `socket.io` (JWT handshake, private `user:<id>` room), `nodemailer` (SMTP + console fallback)
- **AI & Docs**: Optional Google Gemini REST API (`clientsphere-rules-v1` offline fallback), `swagger-ui-express` (OpenAPI 3.0.3 at `/api/docs`)
- **Testing**: `jest` + `supertest` + `socket.io-client`

---

## Folder Structure

```text
ClientSphere-AI-Backend/
├── src/
│   ├── config/           # env.js, db.js (sqlite + mysql)
│   ├── controllers/      # 18 domain & portal/admin controllers
│   ├── jobs/             # 5 IST cron jobs (followupScan, escalation, meetingReminder, healthRecalc, dailyDigest)
│   ├── middleware/       # auth, role, scope, validate (Zod), upload, audit, errorHandler
│   ├── migrations/       # Sequelize schema migrations
│   ├── models/           # 18 Sequelize models + associations with cascade deletes
│   ├── routes/           # schemas.js (Zod) + index.js (/api/v1)
│   ├── seeders/          # seed.js (27 clients across 9 countries + 4 demo users (admin, 2 managers, 1 client))
│   ├── services/         # healthScore, attention, slotFinder, followupRules, escalation, reminder, notification, email, settings, ai/
│   ├── sockets/          # JWT-authenticated Socket.IO server
│   ├── utils/            # timezone.js, apiResponse.js, logger.js
│   ├── swagger.js        # OpenAPI 3.0.3 specification
│   ├── app.js            # Express app setup
│   └── server.js         # HTTP server bootstrap & graceful shutdown
├── tests/
│   ├── setup.js
│   ├── unit/algorithms.test.js
│   └── integration/api.test.js
├── uploads/              # Private uploaded files (gitignored)
├── logs/                 # Winston logs (gitignored)
├── data/                 # Local SQLite database (gitignored)
├── Dockerfile
├── docker-compose.yml    # Node + MySQL 8
├── .env.example
├── .gitignore
├── jest.config.js
└── package.json
```

---

## Quick Start (SQLite — Zero Config)

```bash
cd ClientSphere-AI-Backend
npm install
cp .env.example .env       # PowerShell: Copy-Item .env.example .env
npm run migrate            # Run Sequelize migrations (creates all 18 tables)
npm run seed               # Seed 27 clients across 9 countries + 4 demo users (admin, 2 managers, 1 client)
npm run dev                # Start server on http://localhost:5000
```

## MySQL 8 Setup

Update `.env`:

```env
DB_DIALECT=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=clientsphere_ai
DB_USER=root
DB_PASSWORD=your_mysql_password
```

Then run:

```bash
npm run migrate
npm run seed
npm start
```

## Docker (Node + MySQL 8)

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec api npm run migrate
docker compose exec api npm run seed
```

---

## Demo Logins

Password for all demo accounts: **`Password@123`**

| Role | Email | Scope |
|---|---|---|
| `admin` | `admin@clientsphere.in` | Full system access, settings, holidays, audit logs, cron jobs |
| `manager` | `priya@clientsphere.in` | Scoped to owned clients (`owner_id`) |
| `manager` | `arjun@clientsphere.in` | Second manager, to show that managers cannot see each other's clients |
| `client` | `client@hudson.com` | Client Portal only (Hudson Technologies Inc., hides `is_internal` comments & non-public docs) |

---

## API Documentation

- **Swagger UI**: `http://localhost:5000/api/docs`
- **OpenAPI JSON**: `http://localhost:5000/api/docs.json`
- **API Base Path**: `http://localhost:5000/api/v1`

---

## Running Automated Tests

```bash
npm test
```

Runs all Jest + Supertest unit and integration tests against an isolated in-memory SQLite database.
