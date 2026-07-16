import { Router } from 'express';
import {
  listTags,
  createTag,
  renameTag,
  deleteTag,
} from '../controllers/tagsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', listTags);
router.post('/', requireAuth, requireRole('admin'), createTag);
router.put('/:id', requireAuth, requireRole('admin'), renameTag);
router.delete('/:id', requireAuth, requireRole('admin'), deleteTag);

export default router;
