import type Lenis from 'lenis';

/**
 * Lenis-Smooth-Scroll – nur auf Desktop (Maus/Trackpad) und ohne reduzierte Bewegung.
 * Wird dynamisch nachgeladen: Mobilgeräte laden die Bibliothek gar nicht erst.
 * Lenis scrollt das echte Fenster (kein Transform-Hack): sticky, IntersectionObserver,
 * Scroll-Timelines und Anker funktionieren weiter.
 */
export async function initSmooth(): Promise<Lenis | null> {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) return null;

  const { default: LenisCtor } = await import('lenis');
  const lenis = new LenisCtor({
    autoRaf: true,
    lerp: 0.1,
    smoothWheel: true,
    anchors: { offset: -96 },
    allowNestedScroll: true, // horizontale Slider (Referenzen) scrollen nativ
    gestureOrientation: 'vertical',
  });
  return lenis;
}
