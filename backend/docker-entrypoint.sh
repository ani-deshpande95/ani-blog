#!/bin/sh
set -e

# Wait for PostgreSQL to accept connections before doing anything DB-related.
if [ -n "$PGHOST" ]; then
  echo "Waiting for PostgreSQL at $PGHOST:${PGPORT:-5432}..."
  attempts=0
  until node -e "const net=require('net');const s=net.connect(${PGPORT:-5432},'$PGHOST');s.on('connect',()=>{s.end();process.exit(0)});s.on('error',()=>process.exit(1))" 2>/dev/null; do
    attempts=$((attempts+1))
    if [ "$attempts" -ge 30 ]; then
      echo "Postgres not reachable after 30 attempts, giving up." >&2
      exit 1
    fi
    sleep 2
  done
  echo "PostgreSQL is up."
fi

# Optionally apply schema + seed on startup (controlled by env vars).
if [ "$RUN_MIGRATIONS" = "true" ]; then
  echo "Running migrations..."
  node src/db/migrate.js
fi
if [ "$RUN_SEED" = "true" ]; then
  echo "Running seed..."
  node src/db/seed.js
fi

exec "$@"
