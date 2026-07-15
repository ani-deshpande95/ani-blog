export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Very small, safe renderer that turns the seed content (plain text with
 * "## " headings and `inline code`) into HTML. It escapes everything first,
 * so no raw HTML from the API is ever injected.
 */
export function renderContent(raw: string): string {
  const escape = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  return raw
    .split(/\n\n+/)
    .map((block) => {
      const trimmed = block.trim();
      if (trimmed.startsWith('## ')) {
        return `<h2>${inline(escape(trimmed.slice(3)))}</h2>`;
      }
      return `<p>${inline(escape(trimmed)).replace(/\n/g, '<br/>')}</p>`;
    })
    .join('\n');

  function inline(s: string): string {
    return s.replace(/`([^`]+)`/g, '<code>$1</code>');
  }
}
