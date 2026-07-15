# Ani's Blog — Full-Stack Blog Platform

A minimal, dark-themed blog built with a React + TypeScript frontend and a Node.js + Express + PostgreSQL backend. Includes post listing, individual post pages, category and tag filtering, full-text search, comments, and JWT-based author authentication with a simple admin panel.

```
Ani-blogs-website/
├── backend/            Express REST API + PostgreSQL (Dockerfile)
├── frontend/           React + TypeScript + Vite + Tailwind (Dockerfile + nginx)
└── docker-compose.yml  One-command local stack: db + api + web
```

## Features

- **Frontend:** React + TypeScript (Vite), Tailwind dark theme, fully responsive. Homepage post list, single post pages, category filter, tag filter, debounced search, pagination, comment form, and an author-only admin panel for creating/deleting posts.
- **Backend:** Express REST API, PostgreSQL with full-text search (`tsvector`) and GIN-indexed tag arrays, JWT auth (bcrypt-hashed passwords), Helmet, CORS, rate limiting, and a health check endpoint.
- **Data:** Idempotent schema migration and a seed script with sample posts on software QA, data engineering, and space technology.

## Tech Stack

| Layer    | Technology                                             |
|----------|--------------------------------------------------------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router |
| Backend  | Node.js 18+, Express, PostgreSQL (`pg`), JWT, bcrypt   |
| Infra    | Deployable to AWS (RDS + EC2/Elastic Beanstalk + S3/CloudFront/Amplify) |

---

## Quick Start with Docker (recommended)

The fastest way to run the whole stack — Postgres, API, and frontend — with one command. Requires Docker with the Compose plugin.

```bash
cp .env.example .env          # optional: edit secrets/ports
docker compose up --build
```

Then open **http://localhost:8080**. On first boot the backend waits for Postgres, applies the schema, and seeds sample data plus the admin user (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`).

| Service   | URL                          |
|-----------|------------------------------|
| Frontend  | http://localhost:8080        |
| API       | http://localhost:4000        |
| Postgres  | localhost:5432               |

The frontend (nginx) proxies `/api` to the backend container, so no CORS setup is needed. Data persists in the `pgdata` volume.

> **Note:** `RUN_SEED=true` reseeds (and truncates) the database on every backend start. After your first boot, set `RUN_SEED=false` (and optionally `RUN_MIGRATIONS=false`) in `.env` to preserve your data.

Useful commands:

```bash
docker compose up --build -d     # run detached
docker compose logs -f backend   # tail API logs
docker compose down              # stop
docker compose down -v           # stop and wipe the database volume
```

**Production HTTPS:** the stack includes an optional `caddy` service (behind the `production` profile) that terminates TLS with an auto-renewing Let's Encrypt certificate. Set `DOMAIN=yourblog.com` in `.env` and start with:

```bash
docker compose --profile production up -d --build
```

See `DEPLOYMENT_AWS.md` for the full AWS walkthrough.

---

## Local Development (without Docker)

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 13+ running locally (or a connection string to a remote instance)

### 1. Backend

```bash
cd backend
cp .env.example .env          # then edit .env with your DB credentials + a JWT secret
npm install

# create the database (once), then apply schema + seed data
createdb ani_blog             # or: psql -c "CREATE DATABASE ani_blog;"
npm run db:reset              # runs migrate + seed

npm run dev                   # API on http://localhost:4000
```

The seed script creates an admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in your `.env`. Use those credentials to log in on the frontend.

### 2. Frontend

```bash
cd frontend
cp .env.example .env          # leave VITE_API_URL empty for local dev (uses Vite proxy)
npm install
npm run dev                   # app on http://localhost:5173
```

During development the Vite dev server proxies `/api` to `http://localhost:4000`, so no CORS setup is needed locally.

---

## API Reference

Base path: `/api`

### Auth
| Method | Endpoint          | Auth | Description                       |
|--------|-------------------|------|-----------------------------------|
| POST   | `/auth/login`     | –    | Log in, returns a JWT             |
| GET    | `/auth/me`        | ✔    | Current user from token           |

There is **no public registration**. The site is read-only for visitors — anyone can browse posts, categories, and comments, and leave a comment, without an account. Login exists only for the admin, and all write actions (create/update/delete posts, categories, and comment moderation) require an authenticated **admin** account. Admin accounts are created via the seed script or `npm run db:create-admin` (see below) — never through the API.

### Posts
| Method | Endpoint             | Auth | Description                                        |
|--------|----------------------|------|----------------------------------------------------|
| GET    | `/posts`             | –    | List posts. Query: `search`, `category`, `tag`, `page`, `limit` |
| GET    | `/posts/:slug`       | –    | Get a single post by slug                          |
| GET    | `/posts/tags/all`    | –    | List all distinct tags                             |
| POST   | `/posts`             | ✔    | Create a post                                      |
| PUT    | `/posts/:id`         | ✔    | Update a post                                      |
| DELETE | `/posts/:id`         | ✔    | Delete a post                                      |

### Categories
| Method | Endpoint            | Auth | Description                         |
|--------|---------------------|------|-------------------------------------|
| GET    | `/categories`       | –    | List categories with post counts    |
| POST   | `/categories`       | ✔    | Create a category                   |
| DELETE | `/categories/:id`   | ✔    | Delete a category                   |

### Comments
| Method | Endpoint                   | Auth | Description                     |
|--------|----------------------------|------|---------------------------------|
| GET    | `/posts/:slug/comments`    | –    | List approved comments          |
| POST   | `/posts/:slug/comments`    | –    | Add a comment (public)          |
| DELETE | `/comments/:id`            | ✔    | Delete a comment (moderation)   |

Health check: `GET /health` → `{ "status": "ok" }`

---

## Deploying to AWS (Manual)

This is one straightforward path. Adjust to your preferences (ECS, Fargate, Lightsail, etc.).

### A. Database — Amazon RDS for PostgreSQL

1. RDS → **Create database** → PostgreSQL. Pick an instance size (`db.t4g.micro` is fine to start).
2. Set a master username/password and note the **endpoint** once it's available.
3. **Security group:** allow inbound TCP `5432` from your backend server's security group (not from `0.0.0.0/0`).
4. From a machine that can reach it, initialise the schema and seed:
   ```bash
   cd backend
   # point DATABASE_URL at RDS and enable SSL
   DATABASE_URL="postgresql://USER:PASS@YOUR-RDS-ENDPOINT:5432/ani_blog" PGSSL=true npm run db:reset
   ```

### B. Backend API — EC2 (or Elastic Beanstalk)

**EC2 option:**

1. Launch an Amazon Linux 2023 / Ubuntu instance. Security group: allow inbound `22` (your IP) and `80/443`.
2. Install Node 18+ and clone the repo (or copy the `backend/` folder up).
3. Create `backend/.env` from `.env.example`:
   ```env
   PORT=4000
   NODE_ENV=production
   CORS_ORIGIN=https://your-frontend-domain.com
   DATABASE_URL=postgresql://USER:PASS@YOUR-RDS-ENDPOINT:5432/ani_blog
   PGSSL=true
   JWT_SECRET=<a long random string>
   ```
4. Install and run under a process manager:
   ```bash
   cd backend
   npm ci --omit=dev
   sudo npm install -g pm2
   pm2 start src/server.js --name ani-blog-api
   pm2 save && pm2 startup
   ```
5. Put **Nginx** (or an Application Load Balancer) in front, reverse-proxying `:80/:443` → `:4000`, and terminate TLS with ACM or Let's Encrypt. Point the ALB/target-group health check at `/health`.

**Elastic Beanstalk option:** create a **Node.js** environment, set the same variables under Configuration → Environment properties, and deploy the `backend/` folder. EB runs `npm start` automatically.

### C. Frontend — S3 + CloudFront (or AWS Amplify)

The frontend is a static build.

1. Build with the API URL baked in:
   ```bash
   cd frontend
   echo "VITE_API_URL=https://api.your-domain.com" > .env.production
   npm ci && npm run build      # outputs to frontend/dist
   ```
2. **S3 + CloudFront:**
   - Create an S3 bucket, upload the contents of `dist/`.
   - Create a CloudFront distribution with the bucket as origin.
   - Because this is a single-page app, add a custom error response mapping **403/404 → `/index.html` (200)** so client-side routes resolve.
   - Point your domain at CloudFront via Route 53 and attach an ACM certificate for HTTPS.
3. **AWS Amplify (simpler):** connect the repo, set the build directory to `frontend`, build command `npm run build`, output `dist`, and add `VITE_API_URL` as an environment variable. Amplify handles SPA routing rewrites for you.

### Deployment checklist

- [ ] `JWT_SECRET` is long and random (not the example value)
- [ ] `CORS_ORIGIN` on the backend matches your real frontend URL
- [ ] `PGSSL=true` when connecting to RDS
- [ ] RDS security group only allows the backend, not the public internet
- [ ] Rotate the seeded `ADMIN_PASSWORD` after first login

---

## Scripts

**Backend** (`backend/`)
| Script            | Action                                  |
|-------------------|------------------------------------------|
| `npm run dev`     | Start API with file watching             |
| `npm start`       | Start API (production)                    |
| `npm run db:migrate` | Apply the schema                       |
| `npm run db:seed` | Seed sample data + admin user            |
| `npm run db:reset`| Migrate then seed                        |
| `npm run db:create-admin` | Create/update an admin without reseeding |

**Frontend** (`frontend/`)
| Script            | Action                                   |
|-------------------|-------------------------------------------|
| `npm run dev`     | Vite dev server                           |
| `npm run build`   | Type-check + production build to `dist/`  |
| `npm run preview` | Preview the production build locally      |
| `npm run lint`    | TypeScript type-check only                |

## License

MIT — do whatever you like with it.
