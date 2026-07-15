import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { pool } from '../config/db.js';

dotenv.config();

/**
 * Create (or update) a single admin account without touching any content.
 *
 * Usage:
 *   node src/db/createAdmin.js "Ani" ani@example.com "SuperSecret123"
 * or, falling back to env vars:
 *   ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD  then  npm run db:create-admin
 */
async function createAdmin() {
  const [, , argName, argEmail, argPassword] = process.argv;
  const name = argName || process.env.ADMIN_NAME || 'Admin';
  const email = argEmail || process.env.ADMIN_EMAIL;
  const password = argPassword || process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      'Provide an email and password, either as arguments or via ADMIN_EMAIL / ADMIN_PASSWORD.'
    );
    process.exit(1);
  }
  if (String(password).length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email)
     DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'admin'`,
    [name, email, passwordHash]
  );

  console.log(`✔ Admin account ready: ${email}`);
  await pool.end();
}

createAdmin().catch((err) => {
  console.error('Failed to create admin:', err);
  process.exit(1);
});
