# Deploying Ani's Blog to AWS

## First, an honest note on "static"

Your **frontend** (the React app) is static — just HTML/CSS/JS files — and hosting static files on AWS is nearly free.

But your **backend** (Express API) and **PostgreSQL database** are *not* static. They need a computer that stays running to answer requests and store data. That server is the real (small) cost, and you pay for it no matter which hosting style you pick.

So the practical question isn't "static vs not" — it's **"do I run everything on one small server, or split the static frontend onto a CDN and keep a server for the backend?"**

| Approach | Frontend cost | Backend cost | Complexity | Best for |
|----------|--------------|--------------|------------|----------|
| **A. One small EC2 (whole stack)** | included | one small instance | Low ✅ | Cheapest + simplest — **recommended** |
| **B. S3+CloudFront frontend + EC2 backend** | ~free (CDN) | one small instance | Higher | Global audience, best frontend performance |

**Both cost about the same**, because the backend instance dominates. Option A is cheaper *and* simpler because it needs only one server and one HTTPS certificate. Start with A; move to B later only if you want a global CDN.

> **2026 AWS Free Tier note:** New AWS accounts (created after July 15, 2025) no longer get the old "750 free EC2 hours/month for 12 months." Instead you get **$100 in credits (up to $200)** that expire after **6 months**. Older accounts may still have the legacy 12-month allowances. After credits run out, a small instance is a few dollars a month — check the [AWS Pricing Calculator](https://calculator.aws) for current rates.

---

# Option A — One EC2 instance running the whole Docker stack (recommended)

You already have a working `docker-compose.yml`. This just runs it on a server in the cloud, with a domain and automatic HTTPS.

### Step 1 — Launch an EC2 instance

1. AWS Console → **EC2** → **Launch instance**.
2. **Name:** `ani-blog`.
3. **AMI:** Ubuntu Server 24.04 LTS.
4. **Instance type:** `t3.micro` (x86) or `t4g.micro` (ARM, slightly cheaper). Either is fine for a blog.
5. **Key pair:** create one and download the `.pem` file — you'll need it to SSH in.
6. **Network / Security group:** create one allowing inbound:
   - SSH (port **22**) — source: **My IP** (just you)
   - HTTP (port **80**) — source: Anywhere (`0.0.0.0/0`)
   - HTTPS (port **443**) — source: Anywhere (`0.0.0.0/0`)
7. **Storage:** 20–30 GB gp3 is plenty.
8. Launch.

### Step 2 — Give it a fixed IP (Elastic IP)

An instance's public IP changes on restart; a domain needs a stable one.

1. EC2 → **Elastic IPs** → **Allocate Elastic IP address**.
2. Select it → **Actions → Associate** → choose your `ani-blog` instance.
3. Note the IP (e.g. `52.10.x.x`). *(Keep it associated — an idle, unassociated Elastic IP is billed.)*

### Step 3 — Point your domain at the server

At your domain registrar (where you bought the URL) or in Route 53, add DNS records:

| Type | Name | Value |
|------|------|-------|
| A | `@` (root) | your Elastic IP |
| A | `www` | your Elastic IP |

DNS can take a few minutes to a couple of hours to propagate.

### Step 4 — Connect and install Docker

From your computer:

```bash
chmod 400 your-key.pem
ssh -i your-key.pem ubuntu@YOUR_ELASTIC_IP
```

Then on the server:

```bash
# Install Docker + Compose plugin
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
sudo usermod -aG docker ubuntu
# log out and back in so the group change takes effect
exit
```

SSH back in after that `exit`.

### Step 5 — Get your code onto the server

Easiest is Git (push your project to GitHub first, then):

```bash
git clone https://github.com/YOUR_USERNAME/Ani-blogs-website.git
cd Ani-blogs-website
```

*(No GitHub? From your local machine instead: `scp -i your-key.pem -r ./Ani-blogs-website ubuntu@YOUR_ELASTIC_IP:~/`)*

### Step 6 — Configure environment

```bash
cp .env.example .env
nano .env
```

Set at minimum:

```env
POSTGRES_PASSWORD=<a strong random password>
JWT_SECRET=<paste output of: openssl rand -hex 48>
CORS_ORIGIN=https://yourblog.com
ADMIN_EMAIL=you@yourblog.com
ADMIN_PASSWORD=<a strong admin password>
RUN_MIGRATIONS=true
RUN_SEED=true
```

Save (Ctrl+O, Enter, Ctrl+X).

### Step 7 — Set your domain for HTTPS

HTTPS is already built into the stack via a `caddy` service (in `docker-compose.yml`) that auto-provisions and renews a free Let's Encrypt certificate. You just tell it your domain — add this line to your `.env`:

```env
DOMAIN=yourblog.com
```

To also serve the `www` subdomain, edit the `Caddyfile` in the project root and change the first line to `{$DOMAIN}, www.{$DOMAIN} {`.

### Step 8 — Start the stack (with HTTPS)

Start everything **including Caddy** using the `production` profile:

```bash
docker compose --profile production up -d --build
```

Caddy listens on ports 80/443, gets your certificate automatically (your DNS must already point at this server), and forwards traffic to the frontend container — which serves the site and proxies `/api` to the backend. One domain, one cert, no CORS headaches.

> Leaving off `--profile production` runs the stack without Caddy on plain HTTP at port 8080 — handy for a quick test, but use the profile for the real deployment.

Check it's healthy:

```bash
docker compose ps
docker compose logs -f backend   # Ctrl+C to stop watching
```

Visit **https://yourblog.com** — your blog should be live with the seeded posts.

### Step 9 — Lock it down after first boot

Once it's running and you've confirmed you can log in at `https://yourblog.com/login`:

```bash
nano .env      # set RUN_SEED=false  (so restarts don't wipe your data)
docker compose up -d
```

To create or change your admin later without reseeding:

```bash
docker compose exec backend npm run db:create-admin -- "Ani" you@yourblog.com "NewStrongPassword"
```

**Your admin console:** `https://yourblog.com/ani-console`

---

## Applying code & schema updates

When you pull new code that changes the database schema (like the tags feature), rebuild the images and apply the migration — this is safe and does **not** delete your data:

```bash
cd ~/Ani-blogs-website
git pull
docker compose --profile production up -d --build   # rebuild with new code
docker compose exec backend npm run db:migrate       # apply schema changes (idempotent)
```

`db:migrate` only runs `CREATE TABLE IF NOT EXISTS` and other additive, idempotent statements, so your posts, users, and comments are untouched. (Never use `db:reset` on production — that wipes and reseeds.)

---

## Keeping your data safe

Your posts live in the `pgdata` Docker volume on the instance's EBS disk. Two easy protections:

- **EBS snapshots:** EC2 → Volumes → select the volume → *Create snapshot* (can be scheduled via Data Lifecycle Manager).
- **Database dumps:** periodically run
  ```bash
  docker compose exec db pg_dump -U blog_user ani_blog > backup_$(date +%F).sql
  ```
  and copy the file off the server (or to an S3 bucket).

---

# Option B — Static frontend on S3 + CloudFront (only if you want a CDN)

This puts the frontend files on a global CDN (very cheap, great performance) but you **still** need the EC2 backend from Option A, plus its own HTTPS on an `api.` subdomain. More moving parts, not meaningfully cheaper. Summary:

1. **Backend:** deploy as in Option A steps 1–8, but serve the API on `api.yourblog.com` (point Caddy at the backend and use `api.yourblog.com { reverse_proxy localhost:4000 }`). You no longer need the frontend container running there.
2. **Build the frontend to talk to that API:**
   ```bash
   cd frontend
   echo "VITE_API_URL=https://api.yourblog.com" > .env.production
   npm ci && npm run build      # outputs frontend/dist
   ```
3. **S3:** create a bucket, upload the contents of `frontend/dist`.
4. **CloudFront:** create a distribution with the bucket as origin. Because it's a single-page app, add a **custom error response**: map **403 and 404 → `/index.html` with response code 200**, so client-side routes (like `/ani-console`) resolve.
5. **DNS + TLS:** request an ACM certificate (in `us-east-1`) for `yourblog.com`, attach it to the distribution, and point your domain's DNS at the CloudFront distribution.
6. **CORS:** set `CORS_ORIGIN=https://yourblog.com` on the backend so the browser is allowed to call `api.yourblog.com`.

---

## Quick decision

- **Just want it live, cheapest, least hassle** → Option A.
- **Expecting lots of global readers and want the snappiest frontend** → Option B.

For a personal blog, Option A is the right call.
