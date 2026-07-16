import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { slugify } from '../utils/slugify.js';

const POST_SELECT = `
  SELECT p.id, p.title, p.slug, p.excerpt, p.content, p.cover_image,
         p.tags, p.published, p.created_at, p.updated_at,
         c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
         u.id AS author_id, u.name AS author_name
  FROM posts p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.author_id
`;

/** Ensure any tags used on a post also exist in the managed tags vocabulary. */
async function syncTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return;
  await query(
    `INSERT INTO tags (name)
     SELECT DISTINCT unnest($1::text[])
     ON CONFLICT (name) DO NOTHING`,
    [tags]
  );
}

function shapePost(r) {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    excerpt: r.excerpt,
    content: r.content,
    coverImage: r.cover_image,
    tags: r.tags || [],
    published: r.published,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    category: r.category_id
      ? { id: r.category_id, name: r.category_name, slug: r.category_slug }
      : null,
    author: r.author_id ? { id: r.author_id, name: r.author_name } : null,
  };
}

// GET /api/posts?search=&category=&tag=&page=&limit=
// Supports full-text search, category slug filter, and tag filter with pagination.
export const listPosts = asyncHandler(async (req, res) => {
  const { search, category, tag } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;

  const where = ['p.published = true'];
  const params = [];

  if (search) {
    params.push(search);
    where.push(
      `to_tsvector('english', p.title || ' ' || p.excerpt || ' ' || p.content)
         @@ plainto_tsquery('english', $${params.length})`
    );
  }
  if (category) {
    params.push(category);
    where.push(`c.slug = $${params.length}`);
  }
  if (tag) {
    params.push(tag);
    where.push(`$${params.length} = ANY(p.tags)`);
  }

  const whereClause = `WHERE ${where.join(' AND ')}`;

  // Total count for pagination metadata
  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM posts p
     LEFT JOIN categories c ON c.id = p.category_id
     ${whereClause}`,
    params
  );
  const total = countRes.rows[0].total;

  params.push(limit, offset);
  const { rows } = await query(
    `${POST_SELECT}
     ${whereClause}
     ORDER BY p.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  res.json({
    data: rows.map(shapePost),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

// GET /api/posts/:slug
export const getPostBySlug = asyncHandler(async (req, res) => {
  const { rows } = await query(`${POST_SELECT} WHERE p.slug = $1`, [req.params.slug]);
  if (!rows[0]) return res.status(404).json({ error: 'Post not found.' });
  res.json(shapePost(rows[0]));
});

// GET /api/posts/tags/all — distinct tags across published posts
export const listTags = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT DISTINCT unnest(tags) AS tag
     FROM posts WHERE published = true
     ORDER BY tag ASC`
  );
  res.json(rows.map((r) => r.tag));
});

async function uniqueSlug(base, ignoreId = null) {
  let slug = base || 'post';
  let n = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { rows } = await query(
      'SELECT id FROM posts WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2)',
      [slug, ignoreId]
    );
    if (rows.length === 0) return slug;
    n += 1;
    slug = `${base}-${n}`;
  }
}

// POST /api/posts  (protected)
export const createPost = asyncHandler(async (req, res) => {
  const { title, content, excerpt, coverImage, tags, categoryId, published } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'title and content are required.' });
  }

  const slug = await uniqueSlug(slugify(title));
  const { rows } = await query(
    `INSERT INTO posts (title, slug, excerpt, content, cover_image, tags, category_id, author_id, published)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      title,
      slug,
      excerpt || '',
      content,
      coverImage || null,
      Array.isArray(tags) ? tags : [],
      categoryId || null,
      req.user.id,
      published !== false,
    ]
  );
  await syncTags(Array.isArray(tags) ? tags : []);
  const { rows: full } = await query(`${POST_SELECT} WHERE p.id = $1`, [rows[0].id]);
  res.status(201).json(shapePost(full[0]));
});

// PUT /api/posts/:id  (protected)
export const updatePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await query('SELECT * FROM posts WHERE id = $1', [id]);
  if (!existing.rows[0]) return res.status(404).json({ error: 'Post not found.' });
  const cur = existing.rows[0];

  const { title, content, excerpt, coverImage, tags, categoryId, published } = req.body;
  const newTitle = title ?? cur.title;
  const slug = title && title !== cur.title ? await uniqueSlug(slugify(title), id) : cur.slug;

  await query(
    `UPDATE posts SET
       title = $1, slug = $2, excerpt = $3, content = $4, cover_image = $5,
       tags = $6, category_id = $7, published = $8
     WHERE id = $9`,
    [
      newTitle,
      slug,
      excerpt ?? cur.excerpt,
      content ?? cur.content,
      coverImage ?? cur.cover_image,
      Array.isArray(tags) ? tags : cur.tags,
      categoryId ?? cur.category_id,
      published ?? cur.published,
      id,
    ]
  );
  await syncTags(Array.isArray(tags) ? tags : cur.tags);
  const { rows: full } = await query(`${POST_SELECT} WHERE p.id = $1`, [id]);
  res.json(shapePost(full[0]));
});

// DELETE /api/posts/:id  (protected)
export const deletePost = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM posts WHERE id = $1', [req.params.id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Post not found.' });
  res.status(204).end();
});
