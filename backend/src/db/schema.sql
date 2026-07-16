-- ============================================================
--  Ani Blog — PostgreSQL schema
--  Safe to run repeatedly (idempotent where practical).
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- gen_random_uuid()

-- ---------- Users (authors / admins) ----------
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'author' CHECK (role IN ('author', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Categories ----------
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Posts ----------
CREATE TABLE IF NOT EXISTS posts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title        TEXT        NOT NULL,
  slug         TEXT        NOT NULL UNIQUE,
  excerpt      TEXT        NOT NULL DEFAULT '',
  content      TEXT        NOT NULL,
  cover_image  TEXT,
  tags         TEXT[]      NOT NULL DEFAULT '{}',
  published    BOOLEAN     NOT NULL DEFAULT true,
  category_id  INTEGER     REFERENCES categories(id) ON DELETE SET NULL,
  author_id    UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Tags (managed vocabulary) ----------
-- Posts still store their tags inline as a text[] (posts.tags) for fast
-- filtering; this table is the editable list the admin manages. The two are
-- kept in sync by the API and the backfill below.
CREATE TABLE IF NOT EXISTS tags (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Backfill the tags table from any tags already present on posts (idempotent).
INSERT INTO tags (name)
SELECT DISTINCT unnest(tags) FROM posts
ON CONFLICT (name) DO NOTHING;

-- ---------- Comments ----------
CREATE TABLE IF NOT EXISTS comments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      UUID        NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_name  TEXT        NOT NULL,
  author_email TEXT,
  body         TEXT        NOT NULL,
  approved     BOOLEAN     NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Indexes ----------
CREATE INDEX IF NOT EXISTS idx_posts_category   ON posts (category_id);
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_tags       ON posts USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_comments_post    ON comments (post_id);

-- Full-text search across title + excerpt + content
CREATE INDEX IF NOT EXISTS idx_posts_search ON posts
  USING GIN (to_tsvector('english', title || ' ' || excerpt || ' ' || content));

-- Keep updated_at fresh on any post update
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_posts_updated_at ON posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
