import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Category, Post, Tag } from '../lib/types';
import TagManager from '../components/TagManager';
import CategoryManager from '../components/CategoryManager';

const emptyForm = {
  title: '',
  excerpt: '',
  content: '',
  tags: '',
  categoryId: '',
};

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();

  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    api.listPosts({ limit: 50 }).then((r) => setPosts(r.data)).catch(() => {});
    api.listAllTags().then(setTags).catch(() => {});
    api.listCategories().then(setCategories).catch(() => {});
  }

  useEffect(() => {
    if (!user) return;
    refresh();
  }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function currentTags(): string[] {
    return form.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }

  function toggleTag(name: string) {
    const list = currentTags();
    const next = list.includes(name) ? list.filter((t) => t !== name) : [...list, name];
    set('tags', next.join(', '));
  }

  function resetForm() {
    setForm({ ...emptyForm });
    setEditingId(null);
  }

  function startEdit(post: Post) {
    setEditingId(post.id);
    setForm({
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      tags: post.tags.join(', '),
      categoryId: post.category ? String(post.category.id) : '',
    });
    setStatus(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      tags: currentTags(),
      categoryId: form.categoryId ? Number(form.categoryId) : null,
    } as never;
    try {
      if (editingId) {
        await api.updatePost(editingId, payload);
        setStatus('Post updated.');
      } else {
        await api.createPost(payload);
        setStatus('Post published.');
      }
      resetForm();
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save post.');
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this post?')) return;
    try {
      await api.deletePost(id);
      if (editingId === id) resetForm();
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
        <p className="mt-1 text-sm text-muted">
          Signed in as {user.name} ({user.role})
        </p>
      </div>

      {/* Create / edit post */}
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{editingId ? 'Edit post' : 'New post'}</h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm text-muted hover:text-text transition-colors"
            >
              Cancel edit
            </button>
          )}
        </div>

        <input
          className={inputClass}
          placeholder="Title *"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          required
        />
        <input
          className={inputClass}
          placeholder="Excerpt"
          value={form.excerpt}
          onChange={(e) => set('excerpt', e.target.value)}
        />
        <textarea
          className={inputClass}
          placeholder="Content * (supports ## headings and `inline code`)"
          rows={8}
          value={form.content}
          onChange={(e) => set('content', e.target.value)}
          required
        />

        <div>
          <input
            className={inputClass}
            placeholder="Tags (comma separated)"
            value={form.tags}
            onChange={(e) => set('tags', e.target.value)}
          />
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="text-xs text-muted self-center mr-1">Click to add:</span>
              {tags.map((tag) => {
                const active = currentTags().includes(tag.name);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.name)}
                    className={`rounded-full border px-2 py-0.5 text-xs transition-colors ${
                      active
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border text-muted hover:text-text hover:border-muted'
                    }`}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <select
          className={inputClass}
          value={form.categoryId}
          onChange={(e) => set('categoryId', e.target.value)}
        >
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {status && <p className="text-sm text-green-400">{status}</p>}
        <button
          type="submit"
          className="rounded-lg bg-accent text-bg font-medium px-4 py-2 text-sm hover:bg-accent-hover transition-colors"
        >
          {editingId ? 'Save changes' : 'Publish'}
        </button>
      </form>

      {/* Category & tag managers */}
      <CategoryManager categories={categories} onChange={refresh} />
      <TagManager tags={tags} onChange={refresh} />

      {/* Post list */}
      <div className="space-y-3">
        <h2 className="font-semibold">All posts ({posts.length})</h2>
        {posts.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between rounded-lg border border-border bg-surface p-3"
          >
            <span className="text-sm truncate mr-3">{p.title}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => startEdit(p)}
                className="text-sm text-muted hover:text-text transition-colors"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(p.id)}
                className="text-sm text-red-400 hover:text-red-300 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
