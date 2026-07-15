export default function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 text-sm text-muted flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} Ani. All rights reserved.</span>
        <span>Software QA · Data Engineering · Space Tech</span>
      </div>
    </footer>
  );
}
