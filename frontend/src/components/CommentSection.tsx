import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { Comment } from '../lib/types';
import { formatDate } from '../lib/format';

interface Props {
  slug: string;
  comments: Comment[];
  onNewComment: (c: Comment) => void;
}

export default function CommentSection({ slug, comments, onNewComment }: Props) {
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const comment = await api.createComment(slug, {
        authorName: authorName.trim(),
        authorEmail: authorEmail.trim() || undefined,
        body: body.trim(),
      });
      onNewComment(comment);
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full rounded-lg bg-surface border border-border px-3 py-2 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent transition-colors';

  return (
    <section className="pt-8 border-t border-border space-y-6">
      <h2 className="text-xl font-semibold">
        Comments {comments.length > 0 && <span className="text-muted">({comments.length})</span>}
      </h2>

      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-muted">No comments yet. Be the first to comment.</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs text-muted mb-1">
                <span className="font-medium text-text">{c.authorName}</span>
                <time dateTime={c.createdAt}>{formatDate(c.createdAt)}</time>
              </div>
              <p className="text-sm whitespace-pre-wrap">{c.body}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <h3 className="text-sm font-medium">Leave a comment</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            className={inputClass}
            placeholder="Your name *"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            required
          />
          <input
            className={inputClass}
            type="email"
            placeholder="Email (optional)"
            value={authorEmail}
            onChange={(e) => setAuthorEmail(e.target.value)}
          />
        </div>
        <textarea
          className={inputClass}
          placeholder="Your comment *"
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-accent text-bg font-medium px-4 py-2 text-sm hover:bg-accent-hover disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Posting...' : 'Post comment'}
        </button>
      </form>
    </section>
  );
}
