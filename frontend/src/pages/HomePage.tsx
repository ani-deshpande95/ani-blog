import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Category, Post, Pagination } from '../lib/types';
import PostCard from '../components/PostCard';
import SearchBar from '../components/SearchBar';
import CategoryFilter from '../components/CategoryFilter';
import Spinner from '../components/Spinner';

export default function HomePage() {
  const [params, setParams] = useSearchParams();

  const search = params.get('search') || '';
  const category = params.get('category');
  const tag = params.get('tag');
  const page = Math.max(1, parseInt(params.get('page') || '1', 10));

  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load categories once
  useEffect(() => {
    api.listCategories().then(setCategories).catch(() => {});
  }, []);

  // Load posts whenever a filter changes
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .listPosts({
        search: search || undefined,
        category: category || undefined,
        tag: tag || undefined,
        page,
        limit: 10,
      })
      .then((res) => {
        if (!active) return;
        setPosts(res.data);
        setPagination(res.pagination);
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [search, category, tag, page]);

  // Helpers to update the query string (and reset to page 1 on filter change)
  function update(next: Record<string, string | null>) {
    const merged = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => {
      if (v === null || v === '') merged.delete(k);
      else merged.set(k, v);
    });
    if (!('page' in next)) merged.delete('page');
    setParams(merged);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hey, I'm Ani 👋</h1>
        <p className="mt-1 text-muted">
          Engineer by day, writer by night - sharing what I learn &amp; think as I go.
        </p>
      </div>

      <SearchBar value={search} onChange={(v) => update({ search: v })} />

      <CategoryFilter
        categories={categories}
        selected={category}
        onSelect={(slug) => update({ category: slug })}
      />

      {tag && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <span>
            Filtered by tag: <span className="text-accent">#{tag}</span>
          </span>
          <button onClick={() => update({ tag: null })} className="underline hover:text-text">
            clear
          </button>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading posts..." />
      ) : error ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-red-400">
          {error}
        </p>
      ) : posts.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-8 text-center text-muted">
          No posts found. Try a different search or filter.
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <button
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
            className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-40 hover:bg-surface-hover transition-colors"
          >
            ← Previous
          </button>
          <span className="text-sm text-muted">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            disabled={page >= pagination.totalPages}
            onClick={() => update({ page: String(page + 1) })}
            className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-40 hover:bg-surface-hover transition-colors"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
