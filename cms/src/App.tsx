import * as React from 'react';
import { toast } from 'sonner';
import {
  FileText, Users, MessageSquareQuote, Menu, Building2, Plus, Monitor, Tablet, Smartphone, RotateCw, ExternalLink,
  Loader2, Rocket, Undo2, LogOut, Check, Trash2, Home, PanelLeft, PanelLeftClose, PanelLeftOpen, ChevronRight, CornerDownRight, Copy, LayoutTemplate, LayoutGrid, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Fields } from '@/components/fields/Fields';
import { SectionContext } from '@/components/fields/Blocks';
import { Preview, type Device, type EditSrc, type Shared } from '@/components/Preview';
import { MediaPicker } from '@/components/fields/ImageField';
import { api, ApiError, type MenuInfo, type PageInfo, type Status, type TemplateInfo } from '@/lib/api';
import { PagesContext } from '@/lib/pages';
import { labelOf, resolve, setComponents, type Entry, type Field, type MegaMenu, type Project, type Schema } from '@/lib/schema';
import { cn } from '@/lib/utils';

type Config = { schema: Schema; project: Project };
type Target = { kind: 'page'; page: PageInfo } | { kind: 'file'; entry: Entry };

export default function App() {
  const [authed, setAuthed] = React.useState<boolean | null>(null);
  React.useEffect(() => { api.get<{ authed: boolean }>('/api/session').then((r) => setAuthed(r.authed)).catch(() => setAuthed(false)); }, []);
  if (authed === null) return <div className="grid h-full place-items-center"><Loader2 className="text-muted-foreground animate-spin" /></div>;
  return authed ? <Workspace onLogout={() => setAuthed(false)} /> : <Login onDone={() => setAuthed(true)} />;
}

// ---------- Anmeldung ----------
function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = React.useState('');
  const [err, setErr] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="bg-muted/40 grid h-full place-items-center p-4">
      <form
        className="bg-background w-full max-w-sm rounded-xl border p-8 shadow-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setErr('');
          try { await api.post('/api/login', { password: pw }); onDone(); }
          catch (x) { setErr((x as Error).message); }
          finally { setBusy(false); }
        }}
      >
        <div className="bg-primary text-primary-foreground mb-6 grid size-10 place-items-center rounded-lg"><FileText className="size-5" /></div>
        <h1 className="text-xl font-semibold">Redaktion</h1>
        <p className="text-muted-foreground mt-1 text-sm">Melde dich an, um Inhalte der Website zu bearbeiten.</p>
        <div className="mt-6 flex flex-col gap-2">
          <Label htmlFor="pw">Passwort</Label>
          <Input id="pw" type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err} />
          {err && <p className="text-destructive text-sm">{err}</p>}
        </div>
        <Button className="mt-6 w-full" disabled={busy || !pw}>{busy && <Loader2 className="animate-spin" />} Anmelden</Button>
      </form>
    </div>
  );
}

// ---------- Arbeitsbereich ----------
const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'team-personen': Users, kundenstimmen: MessageSquareQuote, navigation: Menu, einstellungen: Building2,
};

function Workspace({ onLogout }: { onLogout: () => void }) {
  const [config, setConfig] = React.useState<Config | null>(null);
  const [pages, setPages] = React.useState<PageInfo[]>([]);
  const [target, setTarget] = React.useState<Target | null>(null);
  const [status, setStatus] = React.useState<Status | null>(null);
  const [version, setVersion] = React.useState(0);
  const [device, setDevice] = React.useState<Device>('desktop');
  const [previewPath, setPreviewPath] = React.useState('/__preview/');
  const [sidebar, setSidebar] = React.useState(true);
  const [panel, setPanel] = React.useState(() => { const w = Number(store.get('cms-panel')); return w >= PANEL.min && w <= PANEL.max ? w : PANEL.def; });
  const [panelOpen, setPanelOpen] = React.useState(() => store.get('cms-panel-open') !== '0');
  React.useEffect(() => { store.set('cms-panel', String(panel)); }, [panel]);
  React.useEffect(() => { store.set('cms-panel-open', panelOpen ? '1' : '0'); }, [panelOpen]);
  const [newPage, setNewPage] = React.useState<false | { from?: PageInfo; title?: string }>(false);
  const [epoch, setEpoch] = React.useState(0);
  const sync = React.useContext(SectionSync);

  const refreshStatus = React.useCallback(() => api.get<Status>('/api/status').then(setStatus).catch((e) => e instanceof ApiError && e.status === 401 && onLogout()), [onLogout]);
  const [menus, setMenus] = React.useState<MenuInfo[]>([]);
  const [sharedTick, setSharedTick] = React.useState(0);
  const loadPages = React.useCallback(() => {
    api.get<MenuInfo[]>('/api/menus').then(setMenus).catch(() => {});
    return api.get<PageInfo[]>('/api/pages').then((p) => { setPages(p); return p; });
  }, []);

  React.useEffect(() => {
    api.get<Config>('/api/config').then((c) => { setComponents(c.schema.components); setConfig(c); });
    loadPages().then((p) => { const home = p.find((x) => x.home) || p[0]; if (home) setTarget({ kind: 'page', page: home }); });
    refreshStatus();
    const t = setInterval(refreshStatus, 5000);
    return () => clearInterval(t);
  }, [loadPages, refreshStatus]);

  React.useEffect(() => {
    if (target?.kind === 'page') setPreviewPath(target.page.home ? '/__preview/' : `/__preview/${target.page.slug}/`);
    // gemeinsame Inhalte: passende Seite aus cms.config.json → preview zeigen
    const to = target?.kind === 'file' ? config?.project.preview?.[target.entry.name] : undefined;
    if (to) setPreviewPath(`/__preview${to.split('#')[0]}`);
  }, [target, config]);

  // Während direkt in der Vorschau getippt wird, nicht neu laden (sonst geht der Cursor verloren)
  const saved = React.useCallback(() => { if (!sync.editingRef.current) setVersion((v) => v + 1); refreshStatus(); }, [refreshStatus, sync.editingRef]);

  // Gemeinsame Inhalte (Team, Kundenstimmen …) für die Direktbearbeitung in der Vorschau
  React.useEffect(() => {
    if (!config) return;
    const fs = flat(config.schema.content).filter((e) => e.type === 'file' && e.path);
    Promise.all(fs.map((e) => api.get(`/api/content?path=${encodeURIComponent(e.path!)}`).then((data) => ({ name: e.name, data })).catch(() => null)))
      .then((list) => sync.setShared(list.filter(Boolean) as Shared));
  }, [config, epoch, sharedTick]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!config) return <div className="grid h-full place-items-center"><Loader2 className="text-muted-foreground animate-spin" /></div>;

  const entries = flat(config.schema.content);
  const collection = entries.find((e) => e.type === 'collection' && e.name === (config.project.pages?.collection || 'seiten'));
  const files = entries.filter((e) => e.type === 'file');
  const blockLabels: Record<string, string> = Object.fromEntries(((collection?.fields || []).map(resolve).find((f) => f.type === 'block')?.blocks || []).map((b) => [b.name, labelOf(resolve(b))]));

  return (
    <PagesContext.Provider value={pages}>
    <div className="flex h-full flex-col">
      <TopBar status={status} name={config.project.name} onStatus={refreshStatus} onChanged={() => { saved(); setEpoch((e) => e + 1); }} onLogout={onLogout} sidebar={sidebar} setSidebar={setSidebar} />
      <div className="flex min-h-0 flex-1">
        {sidebar && (
          <nav className="bg-sidebar relative z-20 flex w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r p-3">
            <div>
              <div className="flex items-center justify-between px-2 pb-1">
                <p className="text-muted-foreground text-xs font-medium">Seiten</p>
                <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" onClick={() => setNewPage({})} aria-label="Neue Seite"><Plus /></Button></TooltipTrigger><TooltipContent>Neue Seite</TooltipContent></Tooltip>
              </div>
              <PageTree pages={pages} mega={config.project.megaMenu} active={target?.kind === 'page' ? target.page.slug : null} onOpen={(p) => setTarget({ kind: 'page', page: p })} />
            </div>
            <div>
              <p className="text-muted-foreground px-2 pb-1 text-xs font-medium">Gemeinsame Inhalte</p>
              {files.map((e) => (
                <NavItem key={e.name} active={target?.kind === 'file' && target.entry.name === e.name} onClick={() => setTarget({ kind: 'file', entry: e })} icon={ICONS[e.name] || FileText}>
                  {e.label || e.name}
                </NavItem>
              ))}
            </div>
          </nav>
        )}

        {/* Editor bleibt eingeklappt gemountet: Autosave und Direktbearbeitung in der Vorschau laufen weiter */}
        <EditorPanel open={panelOpen} width={panel} onChange={(o, w) => { setPanelOpen(o); setPanel(w); }}>
          {target && collection && (
            <Editor
              key={`${epoch}:${target.kind === 'page' ? target.page.path : target.entry.name}`}
              target={target}
              fields={target.kind === 'page' ? collection.fields || [] : target.entry.fields || []}
              rules={config.project.blocks || {}}
              onSaved={saved}
              onDeleted={async () => { const p = await loadPages(); setTarget({ kind: 'page', page: p.find((x) => x.home) || p[0] }); saved(); }}
              pages={pages}
              onPagesChanged={() => { loadPages(); setSharedTick((t) => t + 1); }}
              menus={menus}
              onDuplicate={(page) => setNewPage({ from: page })}
            />
          )}
        </EditorPanel>

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-11 items-center justify-between gap-2 border-b px-3">
            <div className="flex min-w-0 items-center gap-1">
            <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" onClick={() => setPanelOpen((o) => !o)} aria-label={panelOpen ? 'Bearbeitung einklappen' : 'Bearbeitung ausklappen'} aria-expanded={panelOpen}>{panelOpen ? <PanelLeftClose /> : <PanelLeftOpen />}</Button></TooltipTrigger><TooltipContent>{panelOpen ? 'Bearbeitung einklappen' : 'Bearbeitung ausklappen'}</TooltipContent></Tooltip>
            <span className="text-muted-foreground truncate text-xs">{previewPath.replace('/__preview', '') || '/'}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground mr-2 hidden text-xs xl:inline">Text/Bild anklicken zum Ändern · Fläche wählt den Abschnitt · Menü-Links öffnen die Seite</span>
              <ToggleGroup type="single" value={device} onValueChange={(v) => v && setDevice(v as Device)}>
                <ToggleGroupItem value="desktop" aria-label="Desktop"><Monitor /></ToggleGroupItem>
                <ToggleGroupItem value="tablet" aria-label="Tablet"><Tablet /></ToggleGroupItem>
                <ToggleGroupItem value="mobile" aria-label="Handy"><Smartphone /></ToggleGroupItem>
              </ToggleGroup>
              <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" onClick={() => setVersion((v) => v + 1)} aria-label="Neu laden"><RotateCw /></Button></TooltipTrigger><TooltipContent>Vorschau neu laden</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" asChild><a href={previewPath} target="_blank" rel="noopener" aria-label="In neuem Tab öffnen"><ExternalLink /></a></Button></TooltipTrigger><TooltipContent>Entwurf in neuem Tab</TooltipContent></Tooltip>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <PreviewBridge path={previewPath} version={version} device={device} textMode files={files} onSaved={saved} onOpenFile={(name) => { const e = files.find((x) => x.name === name); if (e) setTarget({ kind: 'file', entry: e }); }} onNavigate={(to) => {
              // Klick auf einen Link in der Vorschau (Navigation): diese Seite im CMS öffnen
              const url = to.replace(/\/?$/, '/');
              const pg = pages.find((p) => p.url === url);
              if (pg) setTarget({ kind: 'page', page: pg });
              else toast.info(`Die Seite ${url} gibt es noch nicht.`, { action: { label: 'Anlegen', onClick: () => setNewPage({ title: url.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') }) } });
            }} />
          </div>
        </section>
      </div>

      <NewPageDialog mega={config.project.megaMenu} menus={menus} open={!!newPage} from={newPage ? newPage.from : undefined} initialTitle={newPage ? newPage.title : undefined} onOpenChange={(o) => !o && setNewPage(false)} pages={pages} blockLabels={blockLabels} onCreated={async (slug) => {
        const p = await loadPages();
        const pg = p.find((x) => x.slug === slug);
        if (pg) setTarget({ kind: 'page', page: pg });
        saved();
        setSharedTick((t) => t + 1);
      }} />
    </div>
    </PagesContext.Provider>
  );
}

const PANEL = { min: 320, max: 760, def: 440 };
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* egal */ } },
};

const EASE = 'transform .32s cubic-bezier(.22,1,.36,1), opacity .32s cubic-bezier(.22,1,.36,1)';

// Bearbeitungsleiste mit Ziehgriff. Beim Ziehen folgt sie dem Zeiger: oberhalb der Mindestbreite wird sie breiter/schmaler,
// darunter gleitet sie nach links aus dem Bild. Beim Loslassen rastet sie ein (offen, Mindestbreite oder zu) –
// das Ein-/Ausfahren läuft nur über transform/opacity, der Platz im Layout wird einmal gesetzt. Pro Frame höchstens ein Style-Update.
function EditorPanel({ open, width, onChange, children }: { open: boolean; width: number; onChange: (open: boolean, width: number) => void; children: React.ReactNode }) {
  const wrap = React.useRef<HTMLElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; from: number; raw: number; lx: number; lt: number; v: number; frame: number } | null>(null);
  const mounted = React.useRef(false);

  const settle = React.useCallback((o: boolean, w: number, animate: boolean) => {
    const a = wrap.current, b = inner.current; if (!a || !b) return;
    b.style.transition = animate ? EASE : 'none';
    a.style.width = (o ? w : 0) + 'px';
    if (o) b.style.width = w + 'px';
    b.style.transform = o ? 'translateX(0)' : 'translateX(-100%)';
    b.style.opacity = o ? '1' : '0';
    b.inert = !o;
  }, []);

  React.useLayoutEffect(() => { settle(open, width, mounted.current); mounted.current = true; }, [open, width, settle]);

  const paint = () => {
    const d = drag.current, a = wrap.current, b = inner.current; if (!d || !a || !b) return;
    d.frame = 0;
    const r = Math.max(0, Math.min(PANEL.max, d.raw));
    a.style.width = r + 'px';
    if (r >= PANEL.min) { b.style.width = r + 'px'; b.style.transform = 'translateX(0)'; }
    else { b.style.width = PANEL.min + 'px'; b.style.transform = `translateX(${r - PANEL.min}px)`; }
  };

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !inner.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = open ? width : 0;
    drag.current = { x: e.clientX, from, raw: from, lx: e.clientX, lt: e.timeStamp, v: 0, frame: 0 };
    const b = inner.current;
    b.inert = false; b.style.transition = 'none'; b.style.opacity = '1';
    if (!open) { b.style.width = PANEL.min + 'px'; b.style.transform = `translateX(${-PANEL.min}px)`; }
    document.documentElement.classList.add('cms-resizing');
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    d.raw = d.from + e.clientX - d.x;
    const dt = e.timeStamp - d.lt;
    if (dt > 0) { d.v = d.v * 0.6 + ((e.clientX - d.lx) / dt) * 0.4; d.lx = e.clientX; d.lt = e.timeStamp; }
    if (!d.frame) d.frame = requestAnimationFrame(paint);
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d) return;
    drag.current = null;
    cancelAnimationFrame(d.frame);
    document.documentElement.classList.remove('cms-resizing');
    window.dispatchEvent(new Event('cms-resized'));
    if (e.timeStamp - d.lt > 80) d.v = 0; // zum Stillstand gekommen → kein Schwung
    const r = d.raw;
    let o = true, w = width;
    if (r >= PANEL.min) w = Math.min(PANEL.max, r);
    else if (d.v > 0.4) w = open ? width : Math.max(PANEL.min, width);      // Schwung nach rechts → aufklappen
    else if (d.v < -0.4 || r < PANEL.min * 0.5) o = false;                  // Schwung nach links oder weit gezogen → zu
    else w = PANEL.min;                                                      // dazwischen → auf Mindestbreite einrasten
    settle(o, w, true);
    onChange(o, w);
  };
  const key = (e: React.KeyboardEvent) => {
    const c = (w: number) => Math.min(PANEL.max, Math.max(PANEL.min, w));
    if (e.key === 'ArrowLeft') { e.preventDefault(); onChange(true, c(width - 24)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); onChange(true, c(width + 24)); }
    else if (e.key === 'Enter') { e.preventDefault(); onChange(!open, width); }
  };

  return (
    <section ref={wrap} className="relative shrink-0">
      <div ref={inner} className="bg-background absolute inset-y-0 left-0 z-10 flex flex-col overflow-hidden border-r">{children}</div>
      <div
        role="separator" aria-orientation="vertical" aria-label="Breite der Bearbeitung" tabIndex={0}
        aria-valuemin={0} aria-valuemax={PANEL.max} aria-valuenow={open ? width : 0}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onDoubleClick={() => onChange(!open, width)} onKeyDown={key}
        title="Ziehen zum Anpassen oder Einklappen · Doppelklick klappt ein/aus"
        className="group absolute inset-y-0 -right-1.5 z-30 w-3 cursor-col-resize touch-none outline-none"
      >
        <span className="bg-brand absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
      </div>
    </section>
  );
}

function flat(list: Entry[], out: Entry[] = []): Entry[] {
  for (const e of list) e.type === 'group' ? flat(e.items || [], out) : out.push(e);
  return out;
}

// Seitenbaum wie das Menü der Website: Seiten mit Unterseiten (Feld „parent“) klappen als Dropdown auf.
// Aufgeklappte Gruppen merkt sich der Browser; die Gruppe der gerade offenen Seite ist immer offen.
function PageTree({ pages, active, onOpen, mega }: { pages: PageInfo[]; active: string | null; onOpen: (p: PageInfo) => void; mega?: MegaMenu }) {
  const megaName = `Mega-Menü „${mega?.label || 'Menü'}“`;
  const mark = (p: PageInfo) => (p.megaHost ? `Hat das ${megaName}` : undefined);
  const kids = React.useMemo(() => {
    const m = new Map<string, PageInfo[]>();
    for (const p of pages) if (p.parent) m.set(p.parent, [...(m.get(p.parent) || []), p]);
    return m;
  }, [pages]);
  const [open, setOpen] = React.useState<Set<string>>(() => { try { return new Set(JSON.parse(store.get('cms-open-groups') || '[]')); } catch { return new Set(); } });
  const save = (n: Set<string>) => { store.set('cms-open-groups', JSON.stringify([...n])); return n; };
  const toggle = (slug: string) => setOpen((o) => { const n = new Set(o); n.has(slug) ? n.delete(slug) : n.add(slug); return save(n); });
  // Wird eine Unterseite geöffnet, klappt ihre Gruppe auf (bleibt danach frei zu-/aufklappbar)
  const activeGroup = pages.find((p) => p.slug === active)?.parent;
  React.useLayoutEffect(() => { if (activeGroup) setOpen((o) => (o.has(activeGroup) ? o : save(new Set(o).add(activeGroup)))); }, [activeGroup]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ul className="flex flex-col gap-px">
      {pages.filter((p) => !p.parent).map((p) => {
        const children = kids.get(p.slug);
        const isOpen = !!children && open.has(p.slug);
        return (
          <li key={p.slug}>
            <div className="relative">
              <NavItem active={active === p.slug} onClick={() => onOpen(p)} icon={p.home ? Home : FileText} pad={!!children} mark={mark(p)}>
                {p.home ? 'Startseite' : p.title}
              </NavItem>
              {children && (
                <button type="button" onClick={() => toggle(p.slug)} aria-expanded={isOpen} aria-label={`Unterseiten von ${p.title} ${isOpen ? 'zuklappen' : 'aufklappen'}`}
                  className="text-muted-foreground hover:text-foreground hover:bg-accent absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center rounded">
                  <ChevronRight className={cn('size-3.5 transition-transform duration-200', isOpen && 'rotate-90')} />
                </button>
              )}
            </div>
            {children && isOpen && (
              <ul className="border-border/80 mt-px ml-[17px] flex flex-col gap-px border-l pl-2">
                {children.map((c) => (
                  <li key={c.slug}><NavItem active={active === c.slug} onClick={() => onOpen(c)} icon={FileText} small>{c.title}</NavItem></li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function NavItem({ active, onClick, icon: Icon, children, pad, small, mark }: { active: boolean; onClick: () => void; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; pad?: boolean; small?: boolean; mark?: string }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined} className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm', pad && 'pr-8', small && 'py-1 text-[13px]', active ? 'bg-accent text-foreground font-medium' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground')}>
      <Icon className="size-4 shrink-0" />
      <span className="truncate">{children}</span>
      {mark && <span title={mark} className="-ml-0.5 flex shrink-0"><LayoutGrid className="text-brand size-3.5" aria-hidden="true" /><span className="sr-only">{mark}</span></span>}
    </button>
  );
}

// ---------- Kopfleiste: Status, Verwerfen, Veröffentlichen ----------
function TopBar({ status, name, onStatus, onChanged, onLogout, sidebar, setSidebar }: {
  status: Status | null; name?: string; onStatus: () => void; onChanged: () => void; onLogout: () => void; sidebar: boolean; setSidebar: (b: boolean) => void;
}) {
  const [busy, setBusy] = React.useState<'publish' | 'discard' | null>(null);
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  const [error, setError] = React.useState<{ msg: string; log?: string } | null>(null);
  const dirty = !!status?.dirty;

  async function publish() {
    setBusy('publish');
    const t = toast.loading('Website wird gebaut und veröffentlicht …');
    try {
      await api.post('/api/publish');
      toast.success('Veröffentlicht – die Änderungen sind jetzt live.', { id: t });
    } catch (e) {
      toast.dismiss(t);
      setError({ msg: (e as ApiError).message, log: (e as ApiError).log });
    } finally { setBusy(null); onStatus(); }
  }
  async function discard() {
    setBusy('discard');
    try { await api.post('/api/discard'); toast.success('Änderungen verworfen'); onChanged(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(null); setConfirmDiscard(false); }
  }

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon-sm" onClick={() => setSidebar(!sidebar)} aria-label="Seitenleiste"><PanelLeft /></Button>
        <span className="truncate text-sm font-semibold">{name || 'Website'}</span>
        <span className="text-muted-foreground text-sm">· Redaktion</span>
      </div>
      <div className="flex items-center gap-2">
        {dirty
          ? <Badge variant="warning">Unveröffentlichte Änderungen</Badge>
          : <Badge variant="success"><Check /> Alles veröffentlicht</Badge>}
        <Button variant="ghost" size="sm" disabled={!dirty || !!busy} onClick={() => setConfirmDiscard(true)}><Undo2 /> Verwerfen</Button>
        <Button size="sm" disabled={!dirty || !!busy || status?.publishing} onClick={publish} className="bg-brand hover:bg-brand/85 text-brand-foreground">
          {busy === 'publish' ? <Loader2 className="animate-spin" /> : <Rocket />} Veröffentlichen
        </Button>
        <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Abmelden" onClick={async () => { await api.post('/api/logout'); onLogout(); }}><LogOut /></Button></TooltipTrigger><TooltipContent>Abmelden</TooltipContent></Tooltip>
      </div>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Alle Änderungen verwerfen?</AlertDialogTitle>
            <AlertDialogDescription>Alle Inhalte werden auf den zuletzt veröffentlichten Stand zurückgesetzt. Hochgeladene Bilder bleiben in der Bildauswahl erhalten.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={discard}>Verwerfen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!error} onOpenChange={(o) => !o && setError(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Veröffentlichen fehlgeschlagen</DialogTitle>
            <DialogDescription>{error?.msg} Bitte die Eingaben prüfen oder die Agentur informieren.</DialogDescription>
          </DialogHeader>
          {error?.log && <pre className="bg-muted max-h-72 overflow-auto rounded-md p-3 text-xs whitespace-pre-wrap">{error.log}</pre>}
        </DialogContent>
      </Dialog>
    </header>
  );
}

// ---------- Editor für eine Seite oder Datei ----------
type Inline = ((src: EditSrc, path: (string | number)[], value: string) => boolean) | null;
type SyncValue = {
  selected: number; setSelected: (i: number) => void;
  labels: Record<number, string>; setLabels: (l: Record<number, string>) => void;
  blocks: unknown[]; setBlocks: (b: unknown[]) => void;
  shared: Shared; setShared: React.Dispatch<React.SetStateAction<Shared>>;
  inlineRef: React.MutableRefObject<Inline>; inlineEndRef: React.MutableRefObject<(() => void) | null>; editingRef: React.MutableRefObject<boolean>;
};
const SectionSync = React.createContext<SyncValue>(null as unknown as SyncValue);

function Editor({ target, fields, rules, onSaved, onDeleted, pages, onPagesChanged, onDuplicate, menus }: { target: Target; fields: Field[]; rules: Project['blocks'] & object; onSaved: () => void; onDeleted: () => void; pages: PageInfo[]; onPagesChanged: () => void; onDuplicate: (p: PageInfo) => void; menus: MenuInfo[] }) {
  const path = target.kind === 'page' ? target.page.path : target.entry.path!;
  const isList = target.kind === 'file' && !!target.entry.list;
  const [data, setData] = React.useState<any>(null);
  const [state, setState] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [tab, setTab] = React.useState<'sections' | 'other'>('sections');
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [saveTpl, setSaveTpl] = React.useState(false);
  const sync = React.useContext(SectionSync);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = React.useRef<any>(null);

  React.useEffect(() => { sync.setSelected(-1); api.get(`/api/content?path=${encodeURIComponent(path)}`).then((d) => { setData(d); latest.current = d; }); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSavedRef = React.useRef(onSaved);
  onSavedRef.current = onSaved;
  const save = React.useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setState('saving');
    try { await api.put(`/api/content?path=${encodeURIComponent(path)}`, latest.current); setState('saved'); onSavedRef.current(); }
    catch (e) { setState('error'); toast.error(`Speichern fehlgeschlagen: ${(e as Error).message}`); }
  }, [path]);
  // Beim Verlassen (andere Seite gewählt) ungespeicherte Eingaben sofort sichern
  React.useEffect(() => () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    api.put(`/api/content?path=${encodeURIComponent(path)}`, latest.current).then(() => onSavedRef.current()).catch(() => {});
  }, [path]);

  const change = (v: any) => {
    setData(v); latest.current = v; setState('saving');
    if (target.kind === 'file') sync.setShared((sh) => sh.map((f) => (f.name === target.entry.name ? { ...f, data: v } : f)));
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 450);
  };

  // Abschnitts-Namen für die Markierung in der Vorschau
  const blockField = fields.map(resolve).find((f) => f.type === 'block');
  // Direkt-Bearbeitung in der Vorschau: Wert an der Stelle (Abschnitt, Feldpfad) setzen
  React.useEffect(() => {
    // Gilt für Abschnitte dieser Seite oder – ist eine gemeinsame Datei geöffnet – für diese Datei
    sync.inlineRef.current = (src, path, value) => {
      if (!latest.current) return false;
      const v = structuredClone(latest.current);
      let o: any;
      if ('index' in src) { if (!blockField) return false; o = v[blockField.name]?.[src.index]; }
      else { if (target.kind !== 'file' || target.entry.name !== src.file) return false; o = v; }
      for (let i = 0; i < path.length - 1; i++) o = o?.[path[i]];
      if (!o || typeof o !== 'object') return false;
      o[path[path.length - 1]] = value;
      change(v);
      return true;
    };
    sync.inlineEndRef.current = () => { sync.editingRef.current = false; if (timer.current) save(); else onSavedRef.current(); };
    return () => { sync.inlineRef.current = null; sync.inlineEndRef.current = null; };
  });
  React.useEffect(() => { sync.setBlocks(blockField && data ? data[blockField.name] || [] : []); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!blockField || !data) return sync.setLabels({});
    const byName = Object.fromEntries((blockField.blocks || []).map((b) => [b.name, labelOf(resolve(b))]));
    const key = blockField.blockKey || '_block';
    sync.setLabels(Object.fromEntries((data[blockField.name] || []).map((b: any, i: number) => [i, byName[b[key]] || b[key]])));
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Menüpunkt (Elternseite) – sofort speichern, damit die Seitenleiste gleich umsortiert
  const setParent = async (parent: string) => {
    const v = { ...latest.current };
    if (parent) v.parent = parent; else delete v.parent;
    setData(v); latest.current = v;
    await save();
    onPagesChanged();
  };

  const title = target.kind === 'page' ? (target.page.home ? 'Startseite' : target.page.title) : target.entry.label || target.entry.name;
  const sectionFields = fields.filter((f) => resolve(f).type === 'block');
  const otherFields = fields.filter((f) => resolve(f).type !== 'block');
  const tabs = sectionFields.length > 0 && otherFields.length > 0;
  const shown = !tabs ? fields : tab === 'sections' ? sectionFields : otherFields;

  return (
    <SectionContext.Provider value={{ selected: sync.selected, select: (i) => sync.setSelected(i), rules: rules || {} }}>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-4">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        <div className="flex items-center gap-1">
          <SaveState state={state} />
          {target.kind === 'page' && (<>
            <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Als Vorlage speichern" onClick={async () => { if (timer.current) await save(); setSaveTpl(true); }}><LayoutTemplate /></Button></TooltipTrigger><TooltipContent>Als Vorlage speichern</TooltipContent></Tooltip>
            <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Seite duplizieren" onClick={async () => { if (timer.current) await save(); onDuplicate(target.page); }}><Copy /></Button></TooltipTrigger><TooltipContent>Seite duplizieren</TooltipContent></Tooltip>
          </>)}
          {target.kind === 'page' && !target.page.home && (
            <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Seite löschen" onClick={() => setConfirmDelete(true)}><Trash2 /></Button></TooltipTrigger><TooltipContent>Seite löschen</TooltipContent></Tooltip>
          )}
        </div>
      </div>
      {tabs && (
        <div className="flex gap-1 border-b px-3 py-2">
          <Button size="sm" variant={tab === 'sections' ? 'secondary' : 'ghost'} onClick={() => setTab('sections')}>Abschnitte</Button>
          <Button size="sm" variant={tab === 'other' ? 'secondary' : 'ghost'} onClick={() => setTab('other')} className="min-w-0 shrink" title="Suchmaschinen &amp; Einstellungen"><span className="truncate">Suchmaschinen &amp; Einstellungen</span></Button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {!data ? <Loader2 className="text-muted-foreground mx-auto mt-10 animate-spin" />
          : isList ? <Fields fields={[{ name: '__list', label: (target as any).entry.label, type: 'object', list: true, fields: (target as any).entry.fields }]} value={{ __list: data }} onChange={(v) => change(v.__list)} />
          : <>
            {target.kind === 'page' && !target.page.home && (!tabs || tab === 'other') && (
              <div className="mb-5 flex flex-col gap-4">
                <MenuSelect id="menu-parent" pages={pages} self={target.page.slug} value={data.parent || ''} onChange={setParent} />
                {menus.length > 0 && (
                  <NavMenus id="menu-nav" menus={menus} value={pages.find((p) => p.slug === target.page.slug)?.menus || []} onChange={async (id, on) => {
                    const m = menus.find((x) => x.id === id);
                    try { await api.post('/api/menu', { slug: target.page.slug, id, on, title: target.page.title }); onPagesChanged(); onSavedRef.current(); toast.success(on ? `In „${m?.label}“ ergänzt` : `Aus „${m?.label}“ entfernt`); }
                    catch (x) { toast.error((x as Error).message); }
                  }} />
                )}
              </div>
            )}
            <Fields fields={shown} value={data} onChange={change} />
          </>}
      </div>

      {target.kind === 'page' && <SaveTemplateDialog open={saveTpl} onOpenChange={setSaveTpl} page={target.page} />}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Seite „{title}“ löschen?</AlertDialogTitle>
            <AlertDialogDescription>Die Seite verschwindet beim nächsten Veröffentlichen von der Website. Denk daran, Links in der Navigation anzupassen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90 text-white" onClick={async () => {
              if (target.kind !== 'page') return;
              try { await api.del(`/api/pages?slug=${encodeURIComponent(target.page.slug)}`); toast.success('Seite gelöscht'); onDeleted(); }
              catch (e) { toast.error((e as Error).message); }
            }}>Löschen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionContext.Provider>
  );
}

function SaveState({ state }: { state: 'idle' | 'saving' | 'saved' | 'error' }) {
  if (state === 'idle') return null;
  return (
    <span className={cn('flex items-center gap-1.5 px-2 text-xs', state === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
      {state === 'saving' ? <><Loader2 className="size-3 animate-spin" /> Speichert …</> : state === 'saved' ? <><Check className="size-3" /> Im Entwurf gespeichert</> : 'Nicht gespeichert'}
    </span>
  );
}

// ---------- Vorschau mit Auswahl-Synchronisation ----------
function PreviewBridge({ files, onSaved, onNavigate, onOpenFile, ...props }: { path: string; version: number; device: Device; textMode: boolean; files: Entry[]; onSaved: () => void; onNavigate: (path: string) => void; onOpenFile: (name: string) => void }) {
  const sync = React.useContext(SectionSync);
  const [pick, setPick] = React.useState<{ src: EditSrc; path: (string | number)[]; value: string } | null>(null);
  // Änderungen an gemeinsamen Dateien, die gerade nicht im Editor offen sind: hier speichern
  const pendingShared = React.useRef<Record<string, unknown>>({});
  const viaEditor = React.useRef(true);

  const edit = (src: EditSrc, path: (string | number)[], value: string) => {
    if (sync.inlineRef.current?.(src, path, value)) { viaEditor.current = true; return; }
    if (!('file' in src)) return;
    viaEditor.current = false;
    const base = pendingShared.current[src.file] ?? sync.shared.find((f) => f.name === src.file)?.data;
    if (base === undefined) return;
    const v: any = structuredClone(base);
    let o = v;
    for (let i = 0; i < path.length - 1; i++) o = o?.[path[i]];
    if (!o || typeof o !== 'object') return;
    o[path[path.length - 1]] = value;
    pendingShared.current[src.file] = v;
    sync.setShared((sh) => sh.map((f) => (f.name === src.file ? { ...f, data: v } : f)));
  };
  const end = async () => {
    if (viaEditor.current && sync.inlineEndRef.current) return sync.inlineEndRef.current();
    const todo = pendingShared.current;
    pendingShared.current = {};
    try {
      await Promise.all(Object.entries(todo).map(([name, data]) => {
        const e = files.find((x) => x.name === name);
        return e?.path ? api.put(`/api/content?path=${encodeURIComponent(e.path)}`, data) : null;
      }));
    } catch (x) { toast.error(`Speichern fehlgeschlagen: ${(x as Error).message}`); }
    sync.editingRef.current = false;
    onSaved();
  };

  return (
    <>
      <Preview
        {...props}
        labels={sync.labels}
        blocks={sync.blocks}
        shared={sync.shared}
        selected={sync.selected}
        onSelect={sync.setSelected}
        onEdit={edit}
        onEditStart={() => { sync.editingRef.current = true; }}
        onEditEnd={end}
        onImage={(src, path, value) => setPick({ src, path, value })}
        onNavigate={onNavigate}
        onOpenFile={onOpenFile}
      />
      <MediaPicker open={!!pick} onOpenChange={(o) => !o && setPick(null)} selected={pick?.value || ''} onPick={(p) => {
        if (!pick) return;
        setPick(null);
        sync.editingRef.current = true;
        edit(pick.src, pick.path, p);
        setTimeout(end, 0);
      }} />
    </>
  );
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = React.useState(-1);
  const [labels, setLabels] = React.useState<Record<number, string>>({});
  const [blocks, setBlocks] = React.useState<unknown[]>([]);
  const [shared, setShared] = React.useState<Shared>([]);
  const inlineRef = React.useRef<Inline>(null);
  const inlineEndRef = React.useRef<(() => void) | null>(null);
  const editingRef = React.useRef(false);
  return <SectionSync.Provider value={{ selected, setSelected, labels, setLabels, blocks, setBlocks, shared, setShared, inlineRef, inlineEndRef, editingRef }}>{children}</SectionSync.Provider>;
}

// ---------- Neue Seite ----------
// Auswahl „Menüpunkt“: Hauptmenü oder unter einer Seite der obersten Ebene (eine Ebene tief, wie das Menü der Website)
function MenuSelect({ id, pages, self, value, onChange }: { id: string; pages: PageInfo[]; self?: string; value: string; onChange: (v: string) => void }) {
  const hasKids = !!self && pages.some((p) => p.parent === self);
  const options = pages.filter((p) => !p.home && !p.parent && !p.slug.includes('/') && p.slug !== self);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Menüpunkt</Label>
      <Select value={value || '__top'} onValueChange={(v) => onChange(v === '__top' ? '' : v)} disabled={hasKids}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__top">Eigener Menüpunkt (oberste Ebene)</SelectItem>
          {options.map((p) => <SelectItem key={p.slug} value={p.slug}><span className="flex items-center gap-2"><CornerDownRight className="text-muted-foreground size-3.5" /> Unter „{p.title}“</span></SelectItem>)}
        </SelectContent>
      </Select>
      <p className="text-muted-foreground text-xs">{hasKids ? 'Diese Seite hat selbst Unterseiten und bleibt deshalb oben.' : 'Legt fest, wo die Seite hier in der Seitenleiste einsortiert ist.'}</p>
    </div>
  );
}

// Navigation: in welchen Menüs (Hauptmenü, Mega-Menü, Footer-Spalten …) die Seite als Link steht – Auswahl per Dropdown
function NavMenus({ id: fid, menus, value, onChange }: { id: string; menus: MenuInfo[]; value: string[]; onChange: (id: string, on: boolean) => void }) {
  const rest = menus.filter((m) => !value.includes(m.id));
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={fid}>In der Navigation</Label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const m = menus.find((x) => x.id === id);
            return m && (
              <li key={id} className="bg-muted flex items-center gap-1.5 rounded-md py-1 pr-1 pl-2 text-xs">
                {m.mega && <LayoutGrid className="text-brand size-3" aria-hidden="true" />}{m.label}
                <button type="button" onClick={() => onChange(id, false)} aria-label={`Aus „${m.label}“ entfernen`} className="hover:bg-background text-muted-foreground hover:text-foreground grid size-5 place-items-center rounded"><X className="size-3" /></button>
              </li>
            );
          })}
        </ul>
      )}
      {rest.length > 0 && (
        <Select value="" onValueChange={(id) => onChange(id, true)}>
          <SelectTrigger id={fid}><SelectValue placeholder="Zu einem Menü hinzufügen …" /></SelectTrigger>
          <SelectContent>{rest.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
      )}
      <p className="text-muted-foreground text-xs">Die Seite erscheint dort als Link. Text und Reihenfolge änderst du unter „Navigation“.</p>
    </div>
  );
}

function ConfirmDelete({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [confirm, setConfirm] = React.useState(false);
  return (
    <Button type="button" variant="ghost" size="icon" className={cn('shrink-0', confirm && 'text-destructive')} title={confirm ? 'Nochmal klicken zum Löschen' : label}
      aria-label={confirm ? `${label} – wirklich?` : label} onClick={() => (confirm ? onConfirm() : setConfirm(true))} onBlur={() => setConfirm(false)}>
      <Trash2 />
    </Button>
  );
}

function NewPageDialog({ open, onOpenChange, onCreated, pages, from, blockLabels, mega, menus, initialTitle }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (slug: string) => void; pages: PageInfo[]; from?: PageInfo; blockLabels: Record<string, string>; mega?: MegaMenu; menus: MenuInfo[]; initialTitle?: string }) {
  const [nav, setNav] = React.useState<string[]>([]);
  const [menuDesc, setMenuDesc] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [parent, setParent] = React.useState('');
  const [template, setTemplate] = React.useState('_leer');
  const [templates, setTemplates] = React.useState<TemplateInfo[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const slug = title.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const loadTemplates = React.useCallback(() => api.get<TemplateInfo[]>('/api/templates').then(setTemplates).catch(() => setTemplates([])), []);

  // Beim Öffnen zurücksetzen; beim Duplizieren Name und Menüpunkt der Vorlage übernehmen
  React.useEffect(() => {
    if (!open) return;
    setTitle(from ? `${from.title} Kopie` : initialTitle ? initialTitle.charAt(0).toUpperCase() + initialTitle.slice(1) : '');
    setParent(from?.parent || '');
    setTemplate('_leer');
    setNav([]); setMenuDesc('');
    if (!from) loadTemplates();
  }, [open, from, initialTitle, loadTemplates]);

  const folder = parent ? pages.find((p) => p.slug === parent)?.childPath || parent : '';
  // Unter der Seite mit dem Mega-Menü: Mega-Menü gleich vorschlagen
  const chooseParent = (p: string) => {
    setParent(p);
    const mg = menus.find((m) => m.mega);
    if (mg && mega && p === mega.parent) setNav((n) => (n.includes(mg.id) ? n : [...n, mg.id]));
  };
  const pick = (t: TemplateInfo) => { setTemplate(t.id); if (t.parent && pages.some((p) => p.slug === t.parent && !p.parent)) chooseParent(t.parent); };
  const cur = templates?.find((t) => t.id === template);
  const needsDesc = nav.some((id) => menus.find((m) => m.id === id)?.usesDesc);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await api.post<{ slug: string }>('/api/pages', { title, slug, parent, menus: nav, menuDesc, ...(from ? { from: from.slug } : { template }) });
            onOpenChange(false); onCreated(r.slug); toast.success(from ? 'Seite dupliziert' : 'Seite angelegt');
          }
          catch (x) { toast.error((x as Error).message); }
          finally { setBusy(false); }
        }} className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{from ? `„${from.home ? 'Startseite' : from.title}“ duplizieren` : 'Neue Seite'}</DialogTitle>
            <DialogDescription>{from ? 'Die Kopie übernimmt alle Abschnitte und Inhalte. Danach änderst du sie in Ruhe.' : 'Abschnitte fügst du danach hinzu, verschiebst oder löschst sie – optional startest du mit einer Vorlage.'}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="np">Name der Seite</Label>
            <Input id="np" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Karriere" />
            <p className="text-muted-foreground text-xs">Adresse: <code className="bg-muted rounded px-1">/{folder ? `${folder}/` : ''}{slug || '…'}/</code></p>
          </div>
          {!from && (
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="np-tpl">Vorlage</Label>
              <div className="flex gap-1">
                <Select value={template} onValueChange={(id) => { const t = templates?.find((x) => x.id === id); if (t) pick(t); }} disabled={!templates}>
                  <SelectTrigger id="np-tpl" className="min-w-0 flex-1"><SelectValue placeholder="Lädt …" /></SelectTrigger>
                  <SelectContent>
                    {(templates || []).map((t) => <SelectItem key={t.id} value={t.id}>{t.label}{t.custom && <span className="text-muted-foreground"> · eigene</span>}</SelectItem>)}
                  </SelectContent>
                </Select>
                {cur?.custom && <ConfirmDelete label={`Vorlage „${cur.label}“ löschen`} onConfirm={async () => {
                  try { await api.del(`/api/templates?id=${cur.id}`); setTemplate('_leer'); loadTemplates(); toast.success(`Vorlage „${cur.label}“ gelöscht`); }
                  catch (x) { toast.error((x as Error).message); }
                }} />}
              </div>
              {cur && (cur.description || cur.blocks.length > 0) && (
                <p className="text-muted-foreground text-xs">{cur.description}{cur.blocks.length > 0 && <><br />{cur.blocks.map((b) => blockLabels[b] || b).join(' · ')}</>}</p>
              )}
            </div>
          )}
          <MenuSelect id="np-parent" pages={pages} value={parent} onChange={chooseParent} />
          {menus.length > 0 && <NavMenus id="np-nav" menus={menus} value={nav} onChange={(id, on) => setNav((n) => (on ? [...n, id] : n.filter((x) => x !== id)))} />}
          {needsDesc && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="np-mega-desc">Kurzbeschreibung im Menü <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input id="np-mega-desc" value={menuDesc} onChange={(e) => setMenuDesc(e.target.value)} placeholder="z. B. Bestandskunden, Support und Beschwerdemanagement." />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Abbrechen</Button>
            <Button disabled={!slug || busy}>{busy && <Loader2 className="animate-spin" />} {from ? 'Duplizieren' : 'Anlegen'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SaveTemplateDialog({ open, onOpenChange, page }: { open: boolean; onOpenChange: (o: boolean) => void; page: PageInfo }) {
  const [label, setLabel] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [exists, setExists] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setLabel(page.home ? '' : page.title); setDescription(''); setExists(false); } }, [open, page]);
  const submit = async (replace: boolean) => {
    setBusy(true);
    try { await api.post('/api/templates', { label, description, from: page.slug, replace }); onOpenChange(false); toast.success(`Vorlage „${label}“ gespeichert`); }
    catch (x) { if (x instanceof ApiError && x.status === 409) setExists(true); else toast.error((x as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(e) => { e.preventDefault(); submit(exists); }} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Als Vorlage speichern</DialogTitle>
            <DialogDescription>Abschnitte und Inhalte dieser Seite werden zur Vorlage. Neue Seiten kannst du dann damit starten – die Seite selbst bleibt unverändert.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-name">Name der Vorlage</Label>
            <Input id="tpl-name" autoFocus value={label} onChange={(e) => { setLabel(e.target.value); setExists(false); }} placeholder="z. B. Dienstleistung" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-desc">Kurze Beschreibung <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Wofür ist die Vorlage gedacht?" />
          </div>
          {exists && <p className="text-destructive text-sm">Eine Vorlage „{label}“ gibt es schon. Nochmal klicken, um sie zu ersetzen.</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Abbrechen</Button>
            <Button disabled={!label.trim() || busy}>{busy && <Loader2 className="animate-spin" />} {exists ? 'Ersetzen' : 'Speichern'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
