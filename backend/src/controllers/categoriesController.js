import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { slugify } from '../utils/slugify.js';

// GET /api/categories  — includes a post count for each category
export const listCategories = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug,
            COUNT(p.id) FILTER (WHERE p.published) AS post_count
     FROM categories c
     LEFT JOIN posts p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.name ASC`
  );
  res.json(rows.map((r) => ({ ...r, post_count: Number(r.post_count) })));
});

// POST /api/categories  (protected)
export const createCategory = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required.' });

  const slug = slugify(name);
  const { rows } = await query(
    `INSERT INTO categories (name, slug) VALUES ($1, $2)
     ON CONFLICT (slug) DO NOTHING
     RETURNING id, name, slug`,
    [name, slug]
  );
  if (!rows[0]) return res.status(409).json({ error: 'Category already exists.' });
  res.status(201).json(rows[0]);
});

// PUT /api/categories/:id  (protected) — rename a category
export const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'name is required.' });

  const slug = slugify(name);

  const existing = await query('SELECT id FROM categories WHERE id = $1', [id]);
  if (!existing.rows[0]) return res.status(404).json({ error: 'Category not found.' });

  const clash = await query(
    'SELECT 1 FROM categories WHERE (name = $1 OR slug = $2) AND id <> $3',
    [name, slug, id]
  );
  if (clash.rowCount > 0) {
    return res.status(409).json({ error: 'Another category already has that name.' });
  }

  const { rows } = await query(
    'UPDATE categories SET name = $1, slug = $2 WHERE id = $3 RETURNING id, name, slug',
    [name, slug, id]
  );
  res.json(rows[0]);
});

// DELETE /api/categories/:id  (protected)
export const deleteCategory = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [req.params.id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Category not found.' });
  res.status(204).end();
});
