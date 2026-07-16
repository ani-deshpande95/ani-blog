import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { Category } from '../lib/types';

interface Props {
  categories: Category[];
  onChange: () => void; // reload categories (and posts, since a delete uncategorizes them)
}

export default function CategoryManager({ categories, onChange }: Props) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    'rounded-lg bg-surface border border-border px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent transition-colors';

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setError(null);
    try {
      await api.createCategory(name);
      setNewName('');
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add category.');
    }
  }

  async function handleRename(id: number) {
    const name = draft.trim();
    if (!name) return;
    setError(null);
    try {
      await api.updateCategory(id, name);
      setEditingId(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename category.');
    }
  }

  async function handleDelete(cat: Category) {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? Posts in it will become uncategorized (they are not deleted).`
      )
    )
      return;
    setError(null);
    try {
      await api.deleteCategory(cat.id);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 className="font-semibold">Categories</h2>
        <p className="text-sm text-muted">
          Deleting a category leaves its posts in place, just uncategorized.
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          className={`flex-1 ${inputClass}`}
          placeholder="New category name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button
          type="submit"
          className="rounded-lg bg-accent text-bg font-medium px-4 py-2 text-sm hover:bg-accent-hover transition-colors"
        >
          Add
        </button>
      </form>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {categories.length === 0 ? (
        <p className="text-sm text-muted">No categories yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {categories.map((cat) => (
            <li key={cat.id} className="flex items-center gap-2 py-2">
              {editingId === cat.id ? (
                <>
                  <input
                    className={`flex-1 ${inputClass}`}
                    value={draft}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRename(cat.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                  <button
                    onClick={() => handleRename(cat.id)}
                    className="text-sm text-accent hover:text-accent-hover"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="text-sm text-muted hover:text-text"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm">
                    {cat.name}
                    {typeof cat.post_count === 'number' && (
                      <span className="ml-2 text-xs text-muted">
                        {cat.post_count} {cat.post_count === 1 ? 'post' : 'posts'}
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => {
                      setEditingId(cat.id);
                      setDraft(cat.name);
                    }}
                    className="text-sm text-muted hover:text-text transition-colors"
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => handleDelete(cat)}
                    className="text-sm text-red-400 hover:text-red-300 transition-colors"
                  >
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
