import { Router } from 'express';
import { deleteComment } from '../controllers/commentsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Creating/listing comments lives under /api/posts/:slug/comments.
// This route handles moderation deletes by comment id — admin only.
router.delete('/:id', requireAuth, requireRole('admin'), deleteComment);

export default router;
