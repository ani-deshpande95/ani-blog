# Pre-Deployment Checklist

Work through this on the server before (and just after) your first production boot. Everything below lives in the root `.env` file — copy it from `.env.example`. `.env` is gitignored, so your secrets never get committed.

> **Note on "admin username":** there is no separate username. You log in with your **email**. Your admin identity is three fields: `ADMIN_NAME` (display name), `ADMIN_EMAIL` (login), and `ADMIN_PASSWORD`.

---

## 1. Generate secrets

Run locally and copy the outputs:

```bash
openssl rand -hex 48    # -> JWT_SECRET  (use a fresh one, different from local)
openssl rand -hex 24    # -> POSTGRES_PASSWORD (or your own strong password)
```

- [ ] Generated a strong, **unique** `JWT_SECRET`
- [ ] Generated a strong `POSTGRES_PASSWORD`

---

## 2. Fill in `.env`

```env
# Database
POSTGRES_USER=blog_user
POSTGRES_PASSWORD=<paste rand -hex 24>
POSTGRES_DB=ani_blog

# Auth
JWT_SECRET=<paste rand -hex 48>
JWT_EXPIRES_IN=7d

# Your admin login
ADMIN_NAME=Ani
ADMIN_EMAIL=you@yourblog.com
ADMIN_PASSWORD=<your strong admin password>

# Domain / networking
DOMAIN=yourblog.com
CORS_ORIGIN=https://yourblog.com

# First boot only (see step 5)
RUN_MIGRATIONS=true
RUN_SEED=true
```

- [ ] `JWT_SECRET` set (production value, not the example)
- [ ] `POSTGRES_PASSWORD` set (strong)
- [ ] `ADMIN_EMAIL` set to your real login email
- [ ] `ADMIN_PASSWORD` set (strong)
- [ ] `ADMIN_NAME` set to your display name
- [ ] `DOMAIN` set to your real domain
- [ ] `CORS_ORIGIN` set to `https://yourblog.com` (with `https://`, no trailing slash)

---

## 3. DNS

Point your domain at the server **before** starting the production profile, or Caddy cannot validate the HTTPS certificate.

- [ ] `A` record for `@` (root) → server's Elastic IP
- [ ] `A` record for `www` → server's Elastic IP
- [ ] DNS has propagated (test: `ping yourblog.com` shows your Elastic IP)

---

## 4. AWS security group

Only open what's needed. Do **not** expose the database or API to the public.

- [ ] Port **22** (SSH) — source: **My IP** only
- [ ] Port **80** (HTTP) — source: anywhere (`0.0.0.0/0`)
- [ ] Port **443** (HTTPS) — source: anywhere (`0.0.0.0/0`)
- [ ] Port **5432** (Postgres) — **NOT** open to the public
- [ ] Port **4000** (API) — **NOT** open to the public (reached internally via nginx/Caddy)

---

## 5. First boot

```bash
docker compose --profile production up -d --build
```

- [ ] Stack started without errors (`docker compose ps` shows services healthy)
- [ ] Site loads over HTTPS at `https://yourblog.com` (valid padlock)
- [ ] Able to log in at `https://yourblog.com/ani-console` with your admin email + password

---

## 6. Lock it down after first boot

While `RUN_SEED=true`, **every restart wipes content and resets your admin password** back to the `.env` value. Turn it off once you've confirmed login works.

- [ ] Set `RUN_SEED=false` in `.env`
- [ ] Re-run: `docker compose --profile production up -d`
- [ ] (Optional) Removed the sample QA/space-tech starter posts from the console

To change admin details later without reseeding:

```bash
docker compose exec backend npm run db:create-admin -- "Ani" you@yourblog.com "NewPassword"
```

---

## 7. Backups

Your posts live in the `pgdata` Docker volume on the instance's EBS disk.

- [ ] Took an initial **EBS snapshot** (EC2 → Volumes → Create snapshot), or
- [ ] Ran a database dump and copied it off the server:
  ```bash
  docker compose exec db pg_dump -U blog_user ani_blog > backup_$(date +%F).sql
  ```
- [ ] (Optional) Scheduled recurring snapshots via Data Lifecycle Manager

---

## Final pre-flight

- [ ] Strong, unique `JWT_SECRET`
- [ ] Strong `POSTGRES_PASSWORD`
- [ ] Real `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- [ ] `DOMAIN` + `CORS_ORIGIN` = `https://yourblog.com`
- [ ] DNS pointed at the server
- [ ] Security group limited to 22 / 80 / 443
- [ ] `RUN_SEED=false` after first boot
- [ ] Backup taken

Once every box is ticked, you're good to go live. 🚀

_See `DEPLOYMENT_AWS.md` for the full step-by-step AWS walkthrough._
