import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// GET /api/posts/:slug/comments — approved comments for a post
export const listComments = asyncHandler(async (req, res) => {
  const post = await query('SELECT id FROM posts WHERE slug = $1', [req.params.slug]);
  if (!post.rows[0]) return res.status(404).json({ error: 'Post not found.' });

  const { rows } = await query(
    `SELECT id, author_name, body, created_at
     FROM comments
     WHERE post_id = $1 AND approved = true
     ORDER BY created_at ASC`,
    [post.rows[0].id]
  );
  res.json(
    rows.map((r) => ({
      id: r.id,
      authorName: r.author_name,
      body: r.body,
      createdAt: r.created_at,
    }))
  );
});

// POST /api/posts/:slug/comments — public: anyone can leave a comment
export const createComment = asyncHandler(async (req, res) => {
  const { authorName, authorEmail, body } = req.body;
  if (!authorName || !body) {
    return res.status(400).json({ error: 'authorName and body are required.' });
  }

  const post = await query('SELECT id FROM posts WHERE slug = $1', [req.params.slug]);
  if (!post.rows[0]) return res.status(404).json({ error: 'Post not found.' });

  const { rows } = await query(
    `INSERT INTO comments (post_id, author_name, author_email, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, author_name, body, created_at`,
    [post.rows[0].id, authorName, authorEmail || null, body]
  );
  const c = rows[0];
  res.status(201).json({
    id: c.id,
    authorName: c.author_name,
    body: c.body,
    createdAt: c.created_at,
  });
});

// DELETE /api/comments/:id  (protected)
export const deleteComment = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM comments WHERE id = $1', [req.params.id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Comment not found.' });
  res.status(204).end();
});
