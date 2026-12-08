/** Root-relative URL inkl. Astro-`base` (z. B. GitHub Pages unter /repo/). */
export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return import.meta.env.BASE_URL + path.slice(1);
}