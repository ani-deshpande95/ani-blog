import { Router } from 'express';
import { login, me } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// No public registration — accounts are created only via the seed script
// or `npm run db:create-admin`. This keeps the site read-only for visitors
// and login restricted to the admin.
router.post('/login', login);
router.get('/me', requireAuth, me);

export default router;
