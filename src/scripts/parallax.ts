import type Lenis from 'lenis';

/**
 * Parallax für Bilder: <div data-parallax="0.12"><img …></div>
 * Das Bild verschiebt sich beim Durchscrollen um ±(Wert × Containerhöhe) und ist dafür leicht vergrößert.
 *
 * Performance: Positionen werden nur bei Größenänderung gemessen, pro Frame wird nur
 * ein transform geschrieben, und nur solange der Container sichtbar ist. Nur Desktop.
 */
export function initParallax(lenis: Lenis | null) {
  const boxes = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'));
  if (!boxes.length) return;
  const mq = matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');

  type Item = { box: HTMLElement; img: HTMLElement; top: number; h: number; amount: number; on: boolean };
  const items: Item[] = boxes.flatMap((box) => {
    const img = box.querySelector<HTMLElement>('img');
    return img ? [{ box, img, top: 0, h: 0, amount: parseFloat(box.dataset.parallax || '0.1'), on: false }] : [];
  });

  const measure = () => {
    for (const it of items) {
      const r = it.box.getBoundingClientRect();
      it.top = r.top + window.scrollY;
      it.h = r.height;
      // so weit vergrößern, dass beim Verschieben nie ein Rand sichtbar wird
      it.img.style.scale = mq.matches ? String(1 + it.amount * 2 + 0.02) : '';
    }
    update();
  };

  const update = (y = window.scrollY) => {
    if (!mq.matches) return;
    const vh = window.innerHeight;
    for (const it of items) {
      if (!it.on) continue;
      // -1 (unten im Bild) … 0 (Mitte) … 1 (oben raus)
      const p = (y + vh / 2 - (it.top + it.h / 2)) / ((vh + it.h) / 2);
      const t = Math.max(-1, Math.min(1, p)) * it.amount * it.h;
      it.img.style.transform = `translate3d(0, ${t.toFixed(1)}px, 0)`;
    }
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const it = items.find((i) => i.box === e.target);
      if (!it) continue;
      it.on = e.isIntersecting;
      // erst jetzt ist die Sektion sicher gerendert (content-visibility): Position frisch messen
      if (it.on) { it.top = e.boundingClientRect.top + window.scrollY; it.h = e.boundingClientRect.height; }
    }
    update();
  }, { rootMargin: '10% 0px' });
  items.forEach((it) => io.observe(it.box));

  const ro = new ResizeObserver(() => measure());
  ro.observe(document.body);
  mq.addEventListener('change', () => {
    if (!mq.matches) items.forEach((it) => { it.img.style.transform = ''; it.img.style.scale = ''; });
    measure();
  });

  if (lenis) lenis.on('scroll', (l: Lenis) => update(l.scroll));
  else {
    let raf = 0;
    window.addEventListener('scroll', () => {
      if (raf || !items.some((i) => i.on)) return;
      raf = requestAnimationFrame(() => { raf = 0; update(); });
    }, { passive: true });
  }
  measure();
}
