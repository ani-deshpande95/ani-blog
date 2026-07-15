import { Router } from 'express';
import {
  listPosts,
  getPostBySlug,
  listTags,
  createPost,
  updatePost,
  deletePost,
} from '../controllers/postsController.js';
import { listComments, createComment } from '../controllers/commentsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Public reads
router.get('/', listPosts);
router.get('/tags/all', listTags);
router.get('/:slug', getPostBySlug);

// Comments nested under a post (public read + public create)
router.get('/:slug/comments', listComments);
router.post('/:slug/comments', createComment);

// Protected writes — admin only
router.post('/', requireAuth, requireRole('admin'), createPost);
router.put('/:id', requireAuth, requireRole('admin'), updatePost);
router.delete('/:id', requireAuth, requireRole('admin'), deletePost);

export default router;
