import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Category, Post } from '../lib/types';

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();

  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    api.listPosts({ limit: 50 }).then((r) => setPosts(r.data)).catch(() => {});
  }

  useEffect(() => {
    if (!user) return;
    refresh();
    api.listCategories().then(setCategories).catch(() => {});
  }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    try {
      await api.createPost({
        title: title.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        categoryId: categoryId ? Number(categoryId) : null,
      } as never);
      setStatus('Post published.');
      setTitle('');
      setExcerpt('');
      setContent('');
      setTags('');
      setCategoryId('');
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create post.');
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this post?')) return;
    try {
      await api.deletePost(id);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete.');
    }
  }

  const inputClass =
    'w-full rounded-lg bg-surface border border-border px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent transition-colors';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Admin</h1>
        <p className="mt-1 text-sm text-muted">Signed in as {user.name} ({user.role})</p>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">New post</h2>
        <input
          className={inputClass}
          placeholder="Title *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <input
          className={inputClass}
          placeholder="Excerpt"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
        />
        <textarea
          className={inputClass}
          placeholder="Content * (supports ## headings and `inline code`)"
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            className={inputClass}
            placeholder="Tags (comma separated)"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
          <select
            className={inputClass}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {status && <p className="text-sm text-green-400">{status}</p>}
        <button
          type="submit"
          className="rounded-lg bg-accent text-bg font-medium px-4 py-2 text-sm hover:bg-accent-hover transition-colors"
        >
          Publish
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="font-semibold">All posts ({posts.length})</h2>
        {posts.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between rounded-lg border border-border bg-surface p-3"
          >
            <span className="text-sm truncate mr-3">{p.title}</span>
            <button
              onClick={() => handleDelete(p.id)}
              className="text-sm text-red-400 hover:text-red-300 transition-colors shrink-0"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
