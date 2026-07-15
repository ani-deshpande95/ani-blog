import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg/80 backdrop-blur">
      <nav className="w-full max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Logo always links home — the only navigation a visitor needs */}
        <Link to="/" className="font-semibold text-text hover:text-accent transition-colors">
          Ani<span className="text-accent">.</span>blog
        </Link>

        <div className="flex items-center gap-4 text-sm">
          {/* Admin-only links — invisible to normal visitors, shown once logged in */}
          {user && (
            <>
              <NavLink
                to="/ani-console"
                className={({ isActive }) =>
                  isActive ? 'text-accent' : 'text-muted hover:text-text transition-colors'
                }
              >
                Admin
              </NavLink>
              <button
                onClick={logout}
                className="text-muted hover:text-text transition-colors"
              >
                Log out
              </button>
            </>
          )}
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
