import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Device = 'desktop' | 'tablet' | 'mobile';
/** Woher ein Wert in der Vorschau stammt: Abschnitt der Seite oder gemeinsame Inhaltsdatei */
export type EditSrc = { index: number } | { file: string };
export type Shared = { name: string; data: unknown }[];
const WIDTH: Record<Device, number> = { desktop: 1440, tablet: 820, mobile: 390 };

/**
 * Live-Vorschau mit zwei iframes: die neue Fassung lädt unsichtbar im Hintergrund,
 * übernimmt die Scrollposition und wird erst dann eingeblendet – kein Flackern beim Tippen.
 */
export function Preview({ path, version, device, labels, blocks, shared, selected, onSelect, textMode, onEdit, onEditStart, onEditEnd, onImage, onNavigate, onOpenFile }: {
  path: string;
  version: number;
  device: Device;
  labels: Record<number, string>;
  blocks: unknown[];
  shared: Shared;
  selected: number;
  onSelect: (i: number) => void;
  textMode: boolean;
  onEdit: (src: EditSrc, path: (string | number)[], value: string) => void;
  onImage: (src: EditSrc, path: (string | number)[], value: string) => void;
  onNavigate: (path: string) => void;
  onOpenFile: (name: string) => void;
  onEditStart: () => void;
  onEditEnd: () => void;
}) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const frames = [React.useRef<HTMLIFrameElement>(null), React.useRef<HTMLIFrameElement>(null)];
  const [active, setActive] = React.useState(0);
  const [srcs, setSrcs] = React.useState<[string, string]>([`${path}?v=0`, 'about:blank']);
  const [loading, setLoading] = React.useState(true);
  const [box, setBox] = React.useState({ w: 800, h: 600 });
  const pending = React.useRef<number | null>(null);
  const retries = React.useRef(0);
  const keepScroll = React.useRef(true);
  const lastSel = React.useRef(selected);
  const latest = React.useRef({ labels, selected, blocks, textMode, shared });
  latest.current = { labels, selected, blocks, textMode, shared };

  // Größe des Vorschau-Bereichs für die Skalierung
  React.useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // Während die Leiste gezogen wird nur die Skalierung (transform) anpassen – die iframe-Größe bleibt,
    // damit die Seite in der Vorschau nicht bei jedem Frame neu umbricht. Beim Loslassen einmal richtig messen.
    let last = { w: el.clientWidth, h: el.clientHeight };
    const ro = new ResizeObserver(([e]) => {
      last = { w: e.contentRect.width, h: e.contentRect.height };
      const st = stage.current;
      if (st && document.documentElement.classList.contains('cms-resizing')) {
        st.style.transform = `translateX(-50%) scale(${Math.min(1, (last.w - 32) / st.offsetWidth)})`;
        return;
      }
      setBox(last);
    });
    const done = () => setBox({ ...last });
    ro.observe(el);
    window.addEventListener('cms-resized', done);
    return () => { ro.disconnect(); window.removeEventListener('cms-resized', done); };
  }, []);

  // Neue Fassung im verdeckten iframe laden
  const loadInactive = React.useCallback((url: string, keep: boolean) => {
    const next = active === 0 ? 1 : 0;
    pending.current = next;
    keepScroll.current = keep;
    setLoading(true);
    setSrcs((s) => { const n = [...s] as [string, string]; n[next] = url; return n; });
  }, [active]);

  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    loadInactive(`${path}?v=${version}`, true);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (first.current) return;
    loadInactive(`${path}?v=${Date.now()}`, false);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = (i: number, msg: object) => frames[i].current?.contentWindow?.postMessage({ cms: true, ...msg }, location.origin);

  React.useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || !e.data?.cms) return;
      const idx = frames.findIndex((f) => f.current?.contentWindow === e.source);
      if (idx < 0) return;
      if (e.data.type === 'ready') {
        // Gerade angelegte Seite noch nicht im Vorschau-Server bekannt → kurz warten und neu laden
        if (e.data.notFound && retries.current < 4) { retries.current++; setTimeout(() => loadInactive(`${path}?v=${Date.now()}`, false), 800); }
        else if (!e.data.notFound) retries.current = 0;
        post(idx, { type: 'labels', labels: latest.current.labels });
        post(idx, { type: 'blocks', blocks: latest.current.blocks });
        post(idx, { type: 'shared', shared: latest.current.shared });
        post(idx, { type: 'mode', edit: latest.current.textMode });
        if (pending.current === idx) {
          const old = frames[active].current?.contentWindow;
          const neu = frames[idx].current?.contentWindow;
          if (keepScroll.current && old && neu) neu.scrollTo(0, old.scrollY);
          post(idx, { type: 'select', index: latest.current.selected, scroll: !keepScroll.current && latest.current.selected >= 0 });
          // kurz warten, bis Bilder/Schriften stehen, dann tauschen
          setTimeout(() => { setActive(idx); setLoading(false); pending.current = null; }, 60);
        } else if (idx === active) {
          post(idx, { type: 'select', index: latest.current.selected, scroll: false });
          setLoading(false);
        }
      }
      if (idx !== active) return;
      // Auswahl kommt aus der Vorschau: nicht zurückscrollen
      if (e.data.type === 'select') { lastSel.current = e.data.index; onSelect(e.data.index); }
      if (e.data.type === 'edit-start') onEditStart();
      if (e.data.type === 'edit') onEdit(e.data.src, e.data.path, e.data.value);
      if (e.data.type === 'image') onImage(e.data.src, e.data.path, e.data.value);
      if (e.data.type === 'navigate') onNavigate(e.data.path);
      if (e.data.type === 'open') onOpenFile(e.data.file);
      if (e.data.type === 'edit-end') onEditEnd();
    };
    addEventListener('message', onMsg);
    return () => removeEventListener('message', onMsg);
  });

  // Auswahl/Labels an die sichtbare Vorschau geben
  React.useEffect(() => { post(active, { type: 'labels', labels }); }, [labels, active]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { post(active, { type: 'blocks', blocks }); }, [blocks, active]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { post(active, { type: 'shared', shared }); }, [shared, active]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { post(active, { type: 'mode', edit: textMode }); }, [textMode, active]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (lastSel.current === selected) return;
    lastSel.current = selected;
    post(active, { type: 'select', index: selected, scroll: selected >= 0 });
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const width = WIDTH[device];
  const scale = Math.min(1, (box.w - 32) / width);
  const height = (box.h - 32) / scale;

  return (
    <div ref={wrap} className="relative h-full w-full overflow-hidden bg-[repeating-conic-gradient(#f4f4f5_0_25%,#fafafa_0_50%)] bg-[length:16px_16px]">
      <div
        ref={stage}
        className="absolute top-4 left-1/2 origin-top overflow-hidden rounded-lg border bg-white shadow-xl"
        style={{ width, height, transform: `translateX(-50%) scale(${scale})` }}
      >
        {frames.map((ref, i) => (
          <iframe
            key={i}
            ref={ref}
            src={srcs[i]}
            title={i === active ? 'Live-Vorschau' : 'Vorschau (lädt)'}
            className={cn('absolute inset-0 size-full border-0', i === active ? 'visible' : 'invisible')}
          />
        ))}
      </div>
      {loading && (
        <div className="bg-background/90 absolute top-6 right-6 flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs shadow-sm">
          <Loader2 className="size-3.5 animate-spin" /> Vorschau wird aktualisiert
        </div>
      )}
    </div>
  );
}
