import type Lenis from 'lenis';

/**
 * Footer liegt (Desktop) hinter der letzten Sektion und wird beim Scrollen aufgedeckt.
 * Der Inhalt fährt dabei gestaffelt mit nach oben.
 *
 * Performance:
 * – keine Layout-Abfragen pro Frame: Seitenende und Footer-Höhe werden nur bei Größenänderung gemessen
 * – pro Frame nur drei transform-Werte (Compositor), keine CSS-Variablen (die würden den ganzen Footer neu stylen)
 * – nur aktiv, solange der Footer sichtbar ist
 */
export function initFooter(lenis: Lenis | null) {
  const ftr = document.querySelector<HTMLElement>('.ftr');
  const page = document.querySelector<HTMLElement>('.page');
  const inner = ftr?.querySelector<HTMLElement>('.ftr__in');
  const cols = ftr?.querySelector<HTMLElement>('.ftr__cols');
  const legal = ftr?.querySelector<HTMLElement>('.ftr__legal');
  if (!ftr || !page || !inner || !cols || !legal) return;

  const mq = matchMedia('(min-width: 900px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)');
  let pageBottom = 0;
  let fh = 1;
  let visible = false;
  let last = -1;

  const measure = () => {
    pageBottom = page.offsetTop + page.offsetHeight;
    fh = Math.max(1, ftr.offsetHeight);
    last = -1;
    update();
  };

  const reset = () => {
    inner.style.transform = cols.style.transform = legal.style.transform = '';
  };

  const update = (y = window.scrollY) => {
    if (!mq.matches || !visible) return;
    const p = Math.min(1, Math.max(0, (y + window.innerHeight - pageBottom) / fh));
    if (Math.abs(p - last) < 0.001) return;
    last = p;
    const q = 1 - p;
    // Inhalt scrollt zu 88 % mit: so taucht das Logo direkt mit der Kante auf.
    // Spalten und Rechtszeile folgen leicht versetzt.
    // dazu leichtes Heranzoomen und deutlich gestaffelte Spalten → sichtbare Tiefe
    inner.style.transform = `translate3d(0, ${(q * fh * 0.88).toFixed(1)}px, 0) scale(${(1 - q * 0.08).toFixed(4)})`;
    cols.style.transform = `translate3d(0, ${(q * 140).toFixed(1)}px, 0)`;
    legal.style.transform = `translate3d(0, ${(q * 240).toFixed(1)}px, 0)`;
  };

  new ResizeObserver(measure).observe(page);
  new ResizeObserver(measure).observe(ftr);
  mq.addEventListener('change', () => { if (mq.matches) measure(); else reset(); });

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) update();
  }).observe(ftr);

  if (lenis) {
    lenis.on('scroll', (l: Lenis) => update(l.scroll));
  } else {
    let raf = 0;
    window.addEventListener('scroll', () => {
      if (!visible || raf) return;
      raf = requestAnimationFrame(() => { raf = 0; update(); });
    }, { passive: true });
  }
  measure();
}
