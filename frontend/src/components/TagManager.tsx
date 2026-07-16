import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { Tag } from '../lib/types';

interface Props {
  tags: Tag[];
  onChange: () => void; // ask parent to reload tags (and posts, since arrays may change)
}

export default function TagManager({ tags, onChange }: Props) {
  const [newTag, setNewTag] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    'rounded-lg bg-surface border border-border px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent transition-colors';

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newTag.trim();
    if (!name) return;
    setError(null);
    try {
      await api.createTag(name);
      setNewTag('');
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add tag.');
    }
  }

  async function handleRename(id: number) {
    const name = draft.trim();
    if (!name) return;
    setError(null);
    try {
      await api.renameTag(id, name);
      setEditingId(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename tag.');
    }
  }

  async function handleDelete(tag: Tag) {
    if (!window.confirm(`Delete tag "${tag.name}"? It will be removed from all posts.`)) return;
    setError(null);
    try {
      await api.deleteTag(tag.id);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete tag.');
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 className="font-semibold">Tags</h2>
        <p className="text-sm text-muted">
          Renaming or deleting a tag updates every post that uses it.
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          className={`flex-1 ${inputClass}`}
          placeholder="New tag name"
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
        />
        <button
          type="submit"
          className="rounded-lg bg-accent text-bg font-medium px-4 py-2 text-sm hover:bg-accent-hover transition-colors"
        >
          Add
        </button>
      </form>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {tags.length === 0 ? (
        <p className="text-sm text-muted">No tags yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {tags.map((tag) => (
            <li key={tag.id} className="flex items-center gap-2 py-2">
              {editingId === tag.id ? (
                <>
                  <input
                    className={`flex-1 ${inputClass}`}
                    value={draft}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRename(tag.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                  <button
                    onClick={() => handleRename(tag.id)}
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
                    #{tag.name}
                    <span className="ml-2 text-xs text-muted">
                      {tag.count} {tag.count === 1 ? 'post' : 'posts'}
                    </span>
                  </span>
                  <button
                    onClick={() => {
                      setEditingId(tag.id);
                      setDraft(tag.name);
                    }}
                    className="text-sm text-muted hover:text-text transition-colors"
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => handleDelete(tag)}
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
