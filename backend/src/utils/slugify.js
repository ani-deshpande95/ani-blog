/** Convert a title into a URL-safe slug. */
export function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')   // strip punctuation
    .replace(/[\s_-]+/g, '-')   // collapse whitespace/underscores to a dash
    .replace(/^-+|-+$/g, '');   // trim leading/trailing dashes
}
