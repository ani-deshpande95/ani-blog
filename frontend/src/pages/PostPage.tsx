import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Comment, Post } from '../lib/types';
import { formatDate, renderContent } from '../lib/format';
import Spinner from '../components/Spinner';
import CommentSection from '../components/CommentSection';

export default function PostPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([api.getPost(slug), api.listComments(slug)])
      .then(([p, c]) => {
        if (!active) return;
        setPost(p);
        setComments(c);
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) return <Spinner label="Loading post..." />;
  if (error || !post)
    return (
      <div className="text-center py-16">
        <p className="text-muted">{error || 'Post not found.'}</p>
        <Link to="/" className="mt-4 inline-block text-accent hover:underline">
          ← Back to all posts
        </Link>
      </div>
    );

  return (
    <article className="space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="text-sm text-muted hover:text-text transition-colors"
      >
        ← Back
      </button>

      <header className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          {post.category && (
            <Link
              to={`/?category=${post.category.slug}`}
              className="rounded-full bg-surface border border-border px-2 py-0.5 text-accent hover:bg-surface-hover"
            >
              {post.category.name}
            </Link>
          )}
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
          {post.author && <span>· {post.author.name}</span>}
        </div>
        <h1 className="text-3xl font-bold leading-tight">{post.title}</h1>
        {post.excerpt && <p className="text-lg text-muted">{post.excerpt}</p>}
      </header>

      {post.coverImage && (
        <img
          src={post.coverImage}
          alt=""
          className="w-full rounded-xl border border-border"
        />
      )}

      <div
        className="article-body"
        dangerouslySetInnerHTML={{ __html: renderContent(post.content) }}
      />

      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
          {post.tags.map((tag) => (
            <Link
              key={tag}
              to={`/?tag=${encodeURIComponent(tag)}`}
              className="rounded-full border border-border px-3 py-1 text-sm text-muted hover:text-accent hover:border-accent transition-colors"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      <CommentSection
        slug={post.slug}
        comments={comments}
        onNewComment={(c) => setComments((prev) => [...prev, c])}
      />
    </article>
  );
}
