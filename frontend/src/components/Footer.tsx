export default function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 text-sm text-muted text-center">
        © {new Date().getFullYear()} Ani. All rights reserved.
      </div>
    </footer>
  );
}
