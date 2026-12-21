import type { ImageMetadata } from 'astro';

// Alle Bilder unter src/assets – Inhalte verweisen per Pfad darauf (z. B. "src/assets/team/nicole.jpg"),
// damit Redaktion/CMS Bilder tauschen kann und Astro sie trotzdem beim Build optimiert.
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/**/*.{jpg,jpeg,png,webp,avif}', { eager: true });

export function image(path?: string | null): ImageMetadata | undefined {
  if (!path) return undefined;
  const key = '/' + path.replace(/^\.?\/+/, '');
  return files[key]?.default;
}
