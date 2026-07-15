import { Link } from 'react-router-dom';
import type { Post } from '../lib/types';
import { formatDate } from '../lib/format';

export default function PostCard({ post }: { post: Post }) {
  return (
    <article className="group rounded-xl border border-border bg-surface hover:bg-surface-hover transition-colors p-5">
      <div className="flex items-center gap-2 text-xs text-muted mb-2">
        {post.category && (
          <span className="rounded-full bg-bg border border-border px-2 py-0.5 text-accent">
            {post.category.name}
          </span>
        )}
        <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
      </div>

      <h2 className="text-lg font-semibold leading-snug">
        <Link to={`/posts/${post.slug}`} className="hover:text-accent transition-colors">
          {post.title}
        </Link>
      </h2>

      <p className="mt-2 text-sm text-muted line-clamp-3">{post.excerpt}</p>

      {post.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <span key={tag} className="text-xs text-muted">
              #{tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
