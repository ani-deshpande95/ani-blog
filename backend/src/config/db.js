import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const useSSL = String(process.env.PGSSL).toLowerCase() === 'true';

// Prefer a single connection string (typical on AWS RDS / Heroku-style hosts),
// otherwise fall back to discrete PG* variables.
const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: useSSL ? { rejectUnauthorized: false } : false,
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT) || 5432,
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
      database: process.env.PGDATABASE,
      ssl: useSSL ? { rejectUnauthorized: false } : false,
    };

export const pool = new pg.Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

/** Small helper so controllers can run parameterised queries cleanly. */
export const query = (text, params) => pool.query(text, params);
