/**
 * Zeilen-Reveal für Überschriften und Absätze (.rv > .rvi).
 *
 * Der Text bleibt im HTML (SEO). Erst kurz bevor ein Element in den Viewport kommt,
 * wird es in seine echten, gerenderten Zeilen zerlegt. Jede Zeile bekommt eine eigene
 * Maske (.ln) mit dem Inhalt (.lni), der per CSS-Transition nach oben gleitet.
 * Animiert wird nur transform – das läuft auf dem Compositor.
 */

type Tok = { node: Node; chain: HTMLElement[]; br?: boolean };

/** Elemente, die als Ganzes in einer Zeile bleiben (z. B. Highlights mit Icon) */
const ATOMIC = '.hl, svg, img';
const STAGGER = 85;
const DURATION = 900;

const sources = new WeakMap<HTMLElement, string>();

function collect(parent: Node, chain: HTMLElement[], out: Tok[]) {
  for (const n of Array.from(parent.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) {
      for (const part of (n.nodeValue ?? '').split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          out.push({ node: document.createTextNode(part), chain });
        } else {
          // auch an Bindestrichen trennen: dort darf der Browser umbrechen
          for (const piece of part.split(/(?<=[-–])(?=.)/)) {
            const w = document.createElement('span');
            w.dataset.w = '';
            w.textContent = piece;
            out.push({ node: w, chain });
          }
        }
      }
    } else if (n instanceof HTMLBRElement) {
      out.push({ node: n, chain, br: true });
    } else if (n instanceof HTMLElement && !n.matches(ATOMIC) && n.childNodes.length) {
      collect(n, [...chain, n], out);
    } else {
      out.push({ node: n, chain });
    }
  }
}

/** Hängt Tokens an ein Ziel an und baut dabei die Inline-Eltern (strong, span …) nach */
function append(target: HTMLElement, toks: Tok[]) {
  let stack: HTMLElement[] = [];
  let clones: HTMLElement[] = [];
  for (const t of toks) {
    if (t.br) continue;
    let same = 0;
    while (same < stack.length && same < t.chain.length && stack[same] === t.chain[same]) same++;
    stack = stack.slice(0, same);
    clones = clones.slice(0, same);
    for (let k = same; k < t.chain.length; k++) {
      const c = t.chain[k].cloneNode(false) as HTMLElement;
      (clones[k - 1] ?? target).appendChild(c);
      stack.push(t.chain[k]);
      clones.push(c);
    }
    (clones[clones.length - 1] ?? target).appendChild(t.node);
  }
}

function split(rv: HTMLElement) {
  // Block-Modus: Element steigt als Ganzes auf (z. B. Zahl mit Icon), keine Zeilenzerlegung
  if (rv.hasAttribute('data-rv-block')) return;
  const rvi = rv.querySelector<HTMLElement>(':scope > .rvi');
  if (!rvi) return;
  const src = sources.get(rvi) ?? rvi.innerHTML;
  sources.set(rvi, src);
  rvi.innerHTML = src;

  const toks: Tok[] = [];
  collect(rvi, [], toks);

  // 1. Wortweise neu aufbauen und messen
  rvi.replaceChildren();
  append(rvi, toks);
  const lines: Tok[][] = [[]];
  let top: number | null = null;
  for (const t of toks) {
    if (t.br) { lines.push([]); top = null; continue; }
    if (t.node.nodeType === Node.ELEMENT_NODE) {
      // Zeilenwechsel über die vertikale Mitte erkennen (robust auch bei Inline-Blocks)
      const r = (t.node as HTMLElement).getBoundingClientRect();
      const cy = r.top + r.height / 2;
      if (top !== null && Math.abs(cy - top) > Math.max(4, r.height * 0.4)) lines.push([]);
      top = cy;
    }
    lines[lines.length - 1].push(t);
  }

  // 2. Zeilen mit eigener Maske aufbauen
  const frag = document.createDocumentFragment();
  lines.filter((l) => l.some((t) => t.node.nodeType === Node.ELEMENT_NODE)).forEach((l, i) => {
    const ln = document.createElement('span');
    ln.className = 'ln';
    ln.style.setProperty('--i', String(i));
    const inner = document.createElement('span');
    inner.className = 'lni';
    append(inner, l);
    ln.appendChild(inner);
    frag.appendChild(ln);
  });
  rvi.replaceChildren(frag);

  // 3. Wort-Spans wieder zu reinem Text machen (schlanker DOM)
  rvi.querySelectorAll('[data-w]').forEach((w) => w.replaceWith(w.textContent ?? ''));
  rvi.normalize();
  rv.classList.add('is-split');
  rv.dataset.lines = String(rvi.childElementCount);
}

function show(rv: HTMLElement) {
  if (!rv.classList.contains('is-split')) split(rv);
  requestAnimationFrame(() => {
    rv.classList.add('is-in');
    const delay = parseFloat(getComputedStyle(rv).getPropertyValue('--d')) || 0;
    const n = Number(rv.dataset.lines ?? 1);
    window.setTimeout(() => rv.classList.add('is-done'), delay + n * STAGGER + DURATION + 50);
  });
}

export function initReveal() {
  const all = Array.from(document.querySelectorAll<HTMLElement>('.rv'));
  if (!all.length) return;

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    all.forEach((rv) => rv.classList.add('is-split', 'is-in', 'is-done'));
    return;
  }

  const start = () => {
    // sofort (Hero): nach dem Laden der Schrift zerlegen und einblenden
    all.filter((rv) => rv.hasAttribute('data-rv-now')).forEach(show);

    // vorbereiten, kurz bevor ein Element in den Viewport kommt
    const prep = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const rv = e.target as HTMLElement;
        if (!rv.classList.contains('is-split')) split(rv);
        prep.unobserve(rv);
      }
    }, { rootMargin: '60% 0px 60% 0px' });

    // einblenden, sobald es sichtbar wird
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        show(e.target as HTMLElement);
        io.unobserve(e.target);
        prep.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });

    all.filter((rv) => !rv.hasAttribute('data-rv-now')).forEach((rv) => { prep.observe(rv); io.observe(rv); });

    // bei Breitenänderung Zeilen neu berechnen (Zustand bleibt erhalten)
    let w = window.innerWidth;
    let t = 0;
    window.addEventListener('resize', () => {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        document.querySelectorAll<HTMLElement>('.rv.is-split').forEach(split);
      }, 200);
    }, { passive: true });
  };

  // Zeilenumbrüche hängen von der Schrift ab: erst nach dem Laden messen (max. 1,5 s warten)
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  document.fonts?.ready.then(go);
  window.setTimeout(go, 1500);
}
