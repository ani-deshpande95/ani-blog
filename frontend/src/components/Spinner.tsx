export default function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted">
      <span className="inline-block h-5 w-5 rounded-full border-2 border-border border-t-accent animate-spin" />
      <span className="text-sm">{label || 'Loading...'}</span>
    </div>
  );
}
