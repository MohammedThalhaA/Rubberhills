/** Helpers shared by the Blog list and article pages. */

export function formatDate(date) {
  if (!date) return '';
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function readingMinutes(post) {
  const words = (post.blocks || [])
    .map((b) => [b.text, ...(b.items || [])].filter(Boolean).join(' '))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Published posts only, newest first. */
export function publishedPosts(posts = []) {
  return posts
    .filter((p) => p && p.status === 'published' && p.slug && p.title)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
