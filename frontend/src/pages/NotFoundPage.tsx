import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="text-center py-24 space-y-4">
      <p className="text-5xl font-bold text-accent">404</p>
      <p className="text-muted">This page drifted off into space.</p>
      <Link to="/" className="inline-block text-accent hover:underline">
        ← Back to home
      </Link>
    </div>
  );
}
