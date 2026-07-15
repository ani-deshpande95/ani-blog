import type { Category } from '../lib/types';

interface Props {
  categories: Category[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
}

export default function CategoryFilter({ categories, selected, onSelect }: Props) {
  const base =
    'rounded-full border px-3 py-1 text-sm transition-colors whitespace-nowrap';
  const active = 'border-accent text-accent bg-accent/10';
  const idle = 'border-border text-muted hover:text-text hover:border-muted';

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onSelect(null)}
        className={`${base} ${selected === null ? active : idle}`}
      >
        All
      </button>
      {categories.map((c) => (
        <button
          key={c.id}
          onClick={() => onSelect(c.slug)}
          className={`${base} ${selected === c.slug ? active : idle}`}
        >
          {c.name}
          {typeof c.post_count === 'number' && (
            <span className="ml-1.5 text-xs opacity-60">{c.post_count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
