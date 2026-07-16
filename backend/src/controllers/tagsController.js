import { pool, query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// GET /api/tags — the managed tag list with how many published posts use each.
export const listTags = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT t.id, t.name, COALESCE(pc.cnt, 0)::int AS count
     FROM tags t
     LEFT JOIN (
       SELECT tag, COUNT(*) AS cnt
       FROM (SELECT unnest(tags) AS tag FROM posts WHERE published) s
       GROUP BY tag
     ) pc ON pc.tag = t.name
     ORDER BY t.name ASC`
  );
  res.json(rows);
});

// POST /api/tags  (admin) — add a new tag to the vocabulary.
export const createTag = asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'name is required.' });

  const { rows } = await query(
    `INSERT INTO tags (name) VALUES ($1)
     ON CONFLICT (name) DO NOTHING
     RETURNING id, name`,
    [name]
  );
  if (!rows[0]) return res.status(409).json({ error: 'That tag already exists.' });
  res.status(201).json({ ...rows[0], count: 0 });
});

// PUT /api/tags/:id  (admin) — rename a tag everywhere it appears.
export const renameTag = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const newName = (req.body.name || '').trim();
  if (!newName) return res.status(400).json({ error: 'name is required.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cur = await client.query('SELECT name FROM tags WHERE id = $1', [id]);
    if (!cur.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tag not found.' });
    }
    const oldName = cur.rows[0].name;

    if (newName !== oldName) {
      // Reject if the target name already exists as a different tag.
      const clash = await client.query(
        'SELECT 1 FROM tags WHERE name = $1 AND id <> $2',
        [newName, id]
      );
      if (clash.rowCount > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'Another tag already has that name.' });
      }

      // Update every post that uses the old tag, then the tag row itself.
      await client.query(
        `UPDATE posts SET tags = array_replace(tags, $1, $2) WHERE $1 = ANY(tags)`,
        [oldName, newName]
      );
      await client.query('UPDATE tags SET name = $1 WHERE id = $2', [newName, id]);
    }

    await client.query('COMMIT');
    res.json({ id: Number(id), name: newName });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/tags/:id  (admin) — remove a tag from the vocabulary and all posts.
export const deleteTag = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cur = await client.query('SELECT name FROM tags WHERE id = $1', [id]);
    if (!cur.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tag not found.' });
    }
    const name = cur.rows[0].name;

    await client.query(
      `UPDATE posts SET tags = array_remove(tags, $1) WHERE $1 = ANY(tags)`,
      [name]
    );
    await client.query('DELETE FROM tags WHERE id = $1', [id]);

    await client.query('COMMIT');
    res.status(204).end();
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});
