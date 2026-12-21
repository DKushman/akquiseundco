/**
 * Welche Seiten gibt es? Interne Links auf Seiten, die (noch) nicht existieren, werden nicht
 * verlinkt – so entstehen keine 404-Links. Sobald die Seite im CMS angelegt ist, greift der Link.
 */
const files = import.meta.glob(['../content/seiten/*.json', '../content/seiten/*/*.json']);
const home = 'startseite';
const routes = new Set(
  Object.keys(files).map((p) => {
    const slug = p.replace('../content/seiten/', '').replace(/\.json$/, '');
    return slug === home ? '/' : `/${slug}/`;
  }),
);

/** Gibt den Link zurück, wenn das Ziel existiert (Anker, tel:, mailto:, extern immer) – sonst undefined. */
export function liveHref(href?: string): string | undefined {
  if (!href) return undefined;
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  let path = href.split(/[?#]/)[0] || '/';
  if (!path.endsWith('/')) path += '/';
  return routes.has(path) ? href : undefined;
}
