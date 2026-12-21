/**
 * DevDesign CMS – Server
 * Läuft im Projekt mit (Ordner cms/) auf dem Server des Kunden.
 *  - Login per Passwort (CMS_PASSWORD), Sitzung als signiertes Cookie
 *  - liest das Inhalts-Schema aus .pages.yml und Regeln aus cms.config.json
 *  - speichert Inhalte als JSON in src/content (= Entwurf), Bilder in src/assets/uploads
 *  - Live-Vorschau: startet `astro dev` (CMS_PREVIEW=1) und reicht es unter /__preview/ durch
 *  - Veröffentlichen: baut nach dist-next und tauscht danach dist aus (nie eine halbe Seite live)
 */
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync, cpSync, readdirSync, statSync, utimesSync } from 'node:fs';
import { join, resolve, relative, extname, dirname, sep } from 'node:path';

// ---------- Pfade & Einstellungen ----------
const CMS_DIR = resolve(import.meta.dir, '..');
const ROOT = resolve(process.env.CMS_SITE_DIR || join(CMS_DIR, '..'));
const DATA = join(CMS_DIR, '.data');
// Seitenvorlagen des Projekts (liegen bewusst außerhalb von src/content: kein Entwurf, „Verwerfen“ löscht sie nicht)
const TPL_DIR = join(ROOT, 'vorlagen');
const UI_DIR = join(CMS_DIR, 'dist');
const PORT = Number(process.env.CMS_PORT || 4300);
const HOST = process.env.CMS_HOST || '127.0.0.1';
const PREVIEW_PORT = Number(process.env.CMS_PREVIEW_PORT || 4301);
const PASSWORD = process.env.CMS_PASSWORD || '';
const OUT_DIR = process.env.CMS_OUT_DIR || 'dist';
const USE_GIT = process.env.CMS_GIT !== '0' && existsSync(join(ROOT, '.git'));
const SESSION_HOURS = 12;
const MAX_UPLOAD = 20 * 1024 * 1024;
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];

if (!PASSWORD || PASSWORD.length < 10) {
  console.error('CMS_PASSWORD fehlt oder ist kürzer als 10 Zeichen. Beispiel: CMS_PASSWORD="…" bun cms/server/index.ts');
  process.exit(1);
}
mkdirSync(DATA, { recursive: true });

const secretFile = join(DATA, 'secret');
const SECRET = process.env.CMS_SECRET || (existsSync(secretFile)
  ? readFileSync(secretFile, 'utf8').trim()
  : (() => { const s = randomBytes(32).toString('hex'); writeFileSync(secretFile, s, { mode: 0o600 }); return s; })());

// ---------- Schema ----------
type Field = { name: string; type?: string; component?: string; list?: boolean | object; fields?: Field[]; blocks?: Field[]; options?: any; [k: string]: any };
type Entry = { name: string; label?: string; type: 'file' | 'collection' | 'group'; path?: string; list?: boolean; fields?: Field[]; items?: Entry[]; [k: string]: any };
type Schema = { media?: any; components?: Record<string, any>; content: Entry[] };

function loadSchema(): Schema {
  const raw = readFileSync(join(ROOT, '.pages.yml'), 'utf8');
  return Bun.YAML.parse(raw) as Schema;
}
function loadProject(): any {
  const p = join(ROOT, 'cms.config.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
}
function flatEntries(list: Entry[], out: Entry[] = []): Entry[] {
  for (const e of list) e.type === 'group' ? flatEntries(e.items || [], out) : out.push(e);
  return out;
}
function mediaEntries(schema: Schema): { name: string; label?: string; input: string; output: string }[] {
  const m = schema.media;
  if (!m) return [];
  if (typeof m === 'string') return [{ name: 'default', input: m, output: m }];
  if (Array.isArray(m)) return m;
  return [{ name: 'default', ...m }];
}

// Nur Dateien, die das Schema freigibt, dürfen gelesen/geschrieben werden
function allowedContentPath(rel: string): Entry | null {
  const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  if (norm.includes('..')) return null;
  for (const e of flatEntries(loadSchema().content)) {
    if (e.type === 'file' && e.path === norm) return e;
    if (e.type === 'collection' && e.path && norm.startsWith(e.path + '/') && PAGE_SLUG.test(norm.slice(e.path.length + 1).replace(/\.json$/, '')) && norm.endsWith('.json')) return e;
  }
  return null;
}
function inside(base: string, p: string) {
  const r = relative(base, p);
  return !!r && !r.startsWith('..') && !resolve(base, r).includes(`..${sep}`);
}

// ---------- Sitzung ----------
const sign = (v: string) => createHmac('sha256', SECRET).update(v).digest('base64url');
function makeSession() {
  const exp = String(Date.now() + SESSION_HOURS * 3600_000);
  return `${exp}.${sign(exp)}`;
}
function validSession(req: Request) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(/(?:^|;\s*)cms_session=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}
function cookie(req: Request, value: string, maxAge: number) {
  const secure = (req.headers.get('x-forwarded-proto') || new URL(req.url).protocol.replace(':', '')) === 'https';
  return `cms_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
const attempts = new Map<string, { n: number; t: number }>();
function tooMany(ip: string) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || now - a.t > 10 * 60_000) { attempts.set(ip, { n: 1, t: now }); return false; }
  a.n++;
  return a.n > 10;
}
function passwordOk(input: string) {
  const a = createHash('sha256').update(input).digest();
  const b = createHash('sha256').update(PASSWORD).digest();
  return timingSafeEqual(a, b);
}

// ---------- Hilfen ----------
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

function writeAtomic(abs: string, content: string | Uint8Array) {
  mkdirSync(dirname(abs), { recursive: true });
  const tmp = `${abs}.tmp-${process.pid}`;
  writeFileSync(tmp, content);
  renameSync(tmp, abs);
}
function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (f.startsWith('.')) continue;
    const p = join(dir, f);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
function hashDir(dir: string) {
  const h = createHash('sha256');
  for (const f of walk(dir).sort()) h.update(relative(dir, f)).update(readFileSync(f));
  return h.digest('hex');
}
function slugify(name: string) {
  return name.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9.]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
// Seiten dürfen eine Ordnerebene haben: seiten/leistungen/telefonakquise.json → /leistungen/telefonakquise/
const PAGE_SLUG = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)?$/;
function pageFiles(dir: string): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    if (f.startsWith('.')) continue;
    if (f.endsWith('.json')) out.push(f);
    else if (SLUG.test(f) && statSync(join(dir, f)).isDirectory()) for (const g of readdirSync(join(dir, f))) if (g.endsWith('.json')) out.push(`${f}/${g}`);
  }
  return out.filter((f) => PAGE_SLUG.test(f.replace(/\.json$/, '')));
}

// Vorlagen: „Standard“ (newPage aus cms.config.json) und „Leer“ sind eingebaut, dazu vorlagen/*.json
type Template = { id: string; label: string; description: string; custom: boolean; page: any };
function listTemplates(proj: any): Template[] {
  const std = proj.newPage || { seo: { title: '', description: '' }, sections: [] };
  const out: Template[] = [
    { id: '_leer', label: 'Ohne Vorlage', description: 'Leere Seite – Abschnitte fügst du selbst hinzu', custom: false, page: { seo: { ...std.seo }, sections: [] } },
    { id: '_standard', label: 'Standard', description: 'Seitenkopf und Kontakt-Aufruf', custom: false, page: std },
  ];
  if (existsSync(TPL_DIR)) for (const f of readdirSync(TPL_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const id = f.slice(0, -5);
    if (!SLUG.test(id)) continue;
    try {
      const { label, description, ...page } = JSON.parse(readFileSync(join(TPL_DIR, f), 'utf8'));
      out.push({ id, label: label || id, description: description || '', custom: true, page });
    } catch {}
  }
  return out;
}
function loadTemplate(proj: any, id: string) {
  const t = listTemplates(proj).find((x) => x.id === id);
  return t && { ...t, page: structuredClone(t.page) };
}

// Navigation (cms.config.json → menus): Listen in Inhaltsdateien, in die Seiten als Eintrag aufgenommen werden.
// item ist eine Vorlage für den Eintrag mit Platzhaltern {title}, {url}, {menuDesc}.
// each: die Liste besteht aus Spalten (z. B. Footer), jede Spalte hat eine eigene Linkliste → je ein Menü.
// mega: true markiert das Mega-Menü (Reihenfolge der Unterseiten in der Seitenleiste).
const pageUrl = (proj: any, slug: string) => (slug === (proj.pages?.home || 'startseite') ? '/' : `/${slug}/`);
const normUrl = (h: unknown) => (typeof h === 'string' ? h.split('#')[0].replace(/\/?$/, '/') : '');
type Menu = { id: string; label: string; abs: string; data: any; items: any[]; item: Record<string, unknown>; usesDesc: boolean; mega: boolean };
function menuDefs(proj: any): any[] {
  if (Array.isArray(proj.menus)) return proj.menus;
  const m = proj.megaMenu; // ältere Konfiguration: nur megaMenu mit file/list
  return m?.file && m?.list ? [{ ...m, label: `Mega-Menü „${m.label || ''}“`, mega: true }] : [];
}
function loadMenus(proj: any): Menu[] {
  const out: Menu[] = [];
  const files = new Map<string, any>();
  menuDefs(proj).forEach((m, i) => {
    if (!m?.file || !m?.list) return;
    const abs = join(ROOT, m.file);
    if (!abs.startsWith(CONTENT_DIR + '/') || !existsSync(abs)) return;
    let data = files.get(abs);
    if (!data) { try { data = JSON.parse(readFileSync(abs, 'utf8')); } catch { return; } files.set(abs, data); }
    if (!Array.isArray(data[m.list])) return;
    const item = m.item || { label: '{title}', href: '{url}' };
    const base = { abs, data, item, usesDesc: JSON.stringify(item).includes('{menuDesc}'), mega: !!m.mega };
    if (m.each) data[m.list].forEach((col: any, j: number) => {
      if (!col || typeof col !== 'object') return;
      if (!Array.isArray(col[m.each])) col[m.each] = [];
      out.push({ ...base, id: `${i}.${j}`, label: String(m.label || '{title}').replace(/\{(\w+)\}/g, (_: string, k: string) => String(col[k] ?? '')), items: col[m.each] });
    });
    else out.push({ ...base, id: String(i), label: String(m.label || m.list), items: data[m.list] });
  });
  return out;
}
const menuHas = (m: Menu, url: string) => m.items.some((i) => normUrl(i.href) === url);
function saveMenus(list: Menu[]) {
  for (const abs of new Set(list.map((m) => m.abs))) writeAtomic(abs, JSON.stringify(list.find((m) => m.abs === abs)!.data, null, 2) + '\n');
  if (list.length) markDirty();
}
/** Seite in Menüs aufnehmen (on) oder daraus entfernen; ids leer = alle Menüs */
function menuSet(proj: any, slug: string, on: boolean, ids: string[] | null, vars: { title?: string; menuDesc?: string } = {}) {
  const url = pageUrl(proj, slug);
  const all = loadMenus(proj);
  const changed: Menu[] = [];
  for (const m of all) {
    if (ids && !ids.includes(m.id)) continue;
    const has = menuHas(m, url);
    if (on && !has) {
      const fill = (v: unknown): unknown => (typeof v === 'string' ? v.replace(/\{(title|url|menuDesc)\}/g, (_, k) => String(k === 'url' ? url : (vars as any)[k] ?? '')) : v);
      m.items.push(Object.fromEntries(Object.entries(m.item).map(([k, v]) => [k, fill(v)])));
      changed.push(m);
    } else if (!on && has) {
      for (let k = m.items.length - 1; k >= 0; k--) if (normUrl(m.items[k].href) === url) m.items.splice(k, 1);
      changed.push(m);
    }
  }
  saveMenus(changed);
  return !ids || all.some((m) => ids.includes(m.id));
}

async function run(cmd: string[], env: Record<string, string> = {}) {
  const p = Bun.spawn(cmd, { cwd: ROOT, env: { ...process.env, ...env }, stdout: 'pipe', stderr: 'pipe' });
  const [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
  const code = await p.exited;
  return { code, log: (out + err).trim() };
}

// ---------- Entwurf vs. veröffentlicht ----------
const CONTENT_DIR = join(ROOT, 'src', 'content');
const SNAP_DIR = join(DATA, 'published-content');
const DIRTY_FLAG = join(DATA, 'entwurf');
// Stand „veröffentlicht“ merken. Gibt es keine offenen CMS-Änderungen, gilt der aktuelle Inhalt
// als veröffentlicht (z. B. nach einem Deploy mit neuen Inhalten durch die Agentur).
function snapshot() {
  rmSync(SNAP_DIR, { recursive: true, force: true });
  cpSync(CONTENT_DIR, SNAP_DIR, { recursive: true });
  rmSync(DIRTY_FLAG, { force: true });
}
if (!existsSync(SNAP_DIR) || !existsSync(DIRTY_FLAG)) snapshot();
const isDirty = () => existsSync(DIRTY_FLAG) && hashDir(CONTENT_DIR) !== hashDir(SNAP_DIR);
let lastPublish: { at: number; ok: boolean; log?: string } | null = existsSync(join(DATA, 'last-publish.json'))
  ? JSON.parse(readFileSync(join(DATA, 'last-publish.json'), 'utf8')) : null;
let publishing = false;

async function publish() {
  publishing = true;
  try {
    const next = `${OUT_DIR}-next`;
    rmSync(join(ROOT, next), { recursive: true, force: true });
    const b = await run([join(ROOT, 'node_modules', '.bin', 'astro'), 'build'], { ASTRO_OUT_DIR: next, CMS_PREVIEW: '' });
    if (b.code !== 0 || !existsSync(join(ROOT, next, 'index.html'))) {
      rmSync(join(ROOT, next), { recursive: true, force: true });
      lastPublish = { at: Date.now(), ok: false, log: b.log.slice(-4000) };
      return lastPublish;
    }
    // Austausch: erst wenn der neue Build komplett ist
    const live = join(ROOT, OUT_DIR), prev = join(ROOT, `${OUT_DIR}-prev`);
    rmSync(prev, { recursive: true, force: true });
    if (existsSync(live)) renameSync(live, prev);
    renameSync(join(ROOT, next), live);
    snapshot();
    if (USE_GIT) {
      await run(['git', 'add', 'src/content', 'src/assets', ...(existsSync(TPL_DIR) ? ['vorlagen'] : [])]);
      await run(['git', '-c', 'user.name=CMS', '-c', 'user.email=cms@localhost', 'commit', '-m', `Inhalte aktualisiert (CMS) – ${new Date().toLocaleString('de-DE')}`]);
    }
    lastPublish = { at: Date.now(), ok: true };
    return lastPublish;
  } finally {
    writeFileSync(join(DATA, 'last-publish.json'), JSON.stringify(lastPublish));
    publishing = false;
  }
}
function discard() {
  rmSync(CONTENT_DIR, { recursive: true, force: true });
  cpSync(SNAP_DIR, CONTENT_DIR, { recursive: true });
  rmSync(DIRTY_FLAG, { force: true });
  refreshRoutes();
}
// astro dev merkt sich die Pfade dynamischer Routen (getStaticPaths). Kommen Seiten dazu oder fallen weg,
// die Routen-Dateien „anfassen“, damit die Vorschau sie neu einliest – sonst zeigt sie 404.
function refreshRoutes() {
  const now = new Date();
  for (const f of walk(join(ROOT, 'src', 'pages'))) if (/^\[.*\]\.(astro|ts|js|md|mdx)$/.test(f.split(sep).pop()!)) { try { utimesSync(f, now, now); } catch {} }
}
const markDirty = () => writeFileSync(DIRTY_FLAG, String(Date.now()));

// ---------- Vorschau (astro dev) ----------
let previewProc: ReturnType<typeof Bun.spawn> | null = null;
let previewReady = false;
function startPreview() {
  previewReady = false;
  previewProc = Bun.spawn([join(ROOT, 'node_modules', '.bin', 'astro'), 'dev', '--port', String(PREVIEW_PORT), '--host', '127.0.0.1', '--ignore-lock'], {
    cwd: ROOT,
    env: { ...process.env, CMS_PREVIEW: '1' },
    stdout: 'ignore',
    stderr: 'inherit',
  });
  previewProc.exited.then((code) => {
    previewReady = false;
    console.warn(`Vorschau beendet (Code ${code}), Neustart in 2 s …`);
    setTimeout(startPreview, 2000);
  });
  const poll = async () => {
    try { await fetch(`http://127.0.0.1:${PREVIEW_PORT}/__preview/`); previewReady = true; }
    catch { setTimeout(poll, 500); }
  };
  setTimeout(poll, 800);
}
if (process.env.CMS_NO_PREVIEW !== '1') startPreview();
process.on('SIGINT', () => { previewProc?.kill(); process.exit(0); });
process.on('SIGTERM', () => { previewProc?.kill(); process.exit(0); });

const previewHelper = readFileSync(join(CMS_DIR, 'server', 'preview-helper.js'), 'utf8');

async function proxyPreview(req: Request, url: URL) {
  if (!previewReady) return new Response('<p style="font:15px system-ui;padding:24px">Vorschau startet …</p><script>setTimeout(()=>location.reload(),1200)</script>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  const headers = new Headers(req.headers);
  headers.delete('host'); headers.delete('cookie'); headers.delete('accept-encoding');
  const res = await fetch(`http://127.0.0.1:${PREVIEW_PORT}${url.pathname}${url.search}`, { method: req.method, headers, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body, redirect: 'manual' });
  const out = new Headers(res.headers);
  out.delete('content-encoding'); out.delete('content-length');
  out.set('cache-control', 'no-store');
  // Vite-Client ohne Websocket: das CMS lädt die Vorschau selbst neu (sonst Verbindungsfehler und Reload-Schleifen)
  if (url.pathname === '/@vite/client') {
    const code = (await res.text()).replace(/new WebSocket\(/g, 'new (class { constructor() {} addEventListener() {} removeEventListener() {} send() {} close() {} get readyState() { return 0; } })(');
    return new Response(code, { status: res.status, headers: out });
  }
  if ((res.headers.get('content-type') || '').includes('text/html')) {
    const html = await res.text();
    // früh im <head>, damit die Vorschau-Einstellungen vor den Seitenskripten greifen
    const tag = `<script>${previewHelper}</script>`;
    const injected = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html;
    return new Response(injected, { status: res.status, headers: out });
  }
  return new Response(res.body, { status: res.status, headers: out });
}

// ---------- Oberfläche ----------
function serveUi(path: string) {
  const file = resolve(UI_DIR, '.' + (path === '/' ? '/index.html' : path));
  if (inside(UI_DIR, file) && existsSync(file) && statSync(file).isFile()) {
    const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    return new Response(Bun.file(file), { headers: { 'cache-control': cache } });
  }
  const index = join(UI_DIR, 'index.html');
  if (!existsSync(index)) return new Response('Oberfläche noch nicht gebaut: im Ordner cms `bun run build` ausführen.', { status: 500 });
  return new Response(Bun.file(index), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
}

// ---------- Server ----------
Bun.serve({
  port: PORT,
  hostname: HOST,
  maxRequestBodySize: MAX_UPLOAD + 1024 * 64,
  async fetch(req, server) {
    const url = new URL(req.url);
    const p = url.pathname;
    const authed = validSession(req);

    if (p.startsWith('/api/')) {
      // Schutz gegen Cross-Site-Anfragen: alle ändernden Aufrufe brauchen diesen Header
      if (req.method !== 'GET' && req.headers.get('x-cms') !== '1') return fail('Ungültige Anfrage', 403);

      if (p === '/api/session') return json({ authed });
      if (p === '/api/login' && req.method === 'POST') {
        const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || server.requestIP(req)?.address || '?';
        if (tooMany(ip)) return fail('Zu viele Versuche. Bitte in 10 Minuten erneut versuchen.', 429);
        const { password } = await req.json().catch(() => ({ password: '' }));
        if (typeof password !== 'string' || !passwordOk(password)) return fail('Passwort ist falsch.', 401);
        attempts.delete(ip);
        return json({ ok: true }, 200, { 'set-cookie': cookie(req, makeSession(), SESSION_HOURS * 3600) });
      }
      if (p === '/api/logout') return json({ ok: true }, 200, { 'set-cookie': cookie(req, '', 0) });
      if (!authed) return fail('Nicht angemeldet', 401);

      if (p === '/api/config') {
        const schema = loadSchema();
        return json({ schema, project: loadProject(), media: mediaEntries(schema) });
      }

      if (p === '/api/content') {
        const rel = url.searchParams.get('path') || '';
        const entry = allowedContentPath(rel);
        if (!entry) return fail('Datei nicht freigegeben', 403);
        const abs = join(ROOT, rel);
        if (req.method === 'GET') {
          if (!existsSync(abs)) return fail('Datei nicht gefunden', 404);
          return json(JSON.parse(readFileSync(abs, 'utf8')));
        }
        if (req.method === 'PUT') {
          const data = await req.json().catch(() => undefined);
          if (data === undefined || typeof data !== 'object' || data === null) return fail('Ungültige Daten');
          if (entry.list ? !Array.isArray(data) : Array.isArray(data)) return fail('Falsche Struktur');
          // Seiten: „Stand“ (seo.updated) automatisch auf heute setzen, wenn sich der Inhalt geändert hat
          let updated: string | undefined;
          if (entry.type === 'collection' && entry.name === (loadProject().pages?.collection || 'seiten') && data.seo && typeof data.seo === 'object') {
            const strip = (o: any) => { if (!o?.seo || typeof o.seo !== 'object') return JSON.stringify(o); const { updated: _u, ...seo } = o.seo; return JSON.stringify({ ...o, seo }); };
            let old: any;
            try { old = JSON.parse(readFileSync(abs, 'utf8')); } catch { old = undefined; }
            if (!old || strip(old) !== strip(data)) data.seo.updated = updated = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
          }
          writeAtomic(abs, JSON.stringify(data, null, 2) + '\n');
          markDirty();
          return json({ ok: true, ...(updated ? { updated } : {}) });
        }
      }

      // Seiten (Sammlung): auflisten, anlegen, in den Papierkorb legen
      if (p === '/api/pages') {
        const proj = loadProject();
        const coll = flatEntries(loadSchema().content).find((e) => e.name === (proj.pages?.collection || 'seiten') && e.type === 'collection');
        if (!coll?.path) return fail('Keine Seiten-Sammlung im Schema', 404);
        const dir = join(ROOT, coll.path);
        if (req.method === 'GET') {
          const home = proj.pages?.home || 'startseite';
          const list = pageFiles(dir).map((f) => {
            const slug = f.replace(/\.json$/, '');
            let title = slug, parent: string | undefined, childPath: string | undefined;
            try {
              const d = JSON.parse(readFileSync(join(dir, f), 'utf8'));
              title = (d.seo?.title || slug).split(/\s[|–-]\s|[:,]/)[0].trim() || slug;
              if (typeof d.parent === 'string') parent = d.parent;
              if (typeof d.childPath === 'string' && SLUG.test(d.childPath)) childPath = d.childPath;
            } catch {}
            return { slug, title, path: `${coll.path}/${f}`, url: pageUrl(proj, slug), home: slug === home, parent, childPath: childPath || slug, menus: [] as string[], megaHost: slug === proj.megaMenu?.parent, menuIndex: -1 };
          });
          // Menü-Ebene: nur eine Ebene tief, Elternseite muss existieren und selbst oben stehen
          const top = new Set(list.filter((x) => !x.parent).map((x) => x.slug));
          for (const x of list) if (x.parent && (x.parent === x.slug || x.parent === home || !top.has(x.parent))) x.parent = undefined;
          const ms = loadMenus(proj);
          const mega = ms.find((m) => m.mega);
          for (const x of list) {
            x.menus = ms.filter((m) => menuHas(m, x.url)).map((m) => m.id);
            if (mega) x.menuIndex = mega.items.findIndex((i) => normUrl(i.href) === x.url);
          }
          // Reihenfolge wie im Menü: oben nach pages.order, Unterseiten nach Mega-Menü, Rest alphabetisch
          const order: string[] = proj.pages?.order || [];
          const rank = (x: (typeof list)[number]) => (x.home ? -1 : x.parent ? (x.menuIndex >= 0 ? x.menuIndex : 1e3) : order.includes(x.slug) ? order.indexOf(x.slug) : order.length);
          list.sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'de'));
          return json(list);
        }
        if (req.method === 'POST') {
          const { slug: raw, title, parent, template, from, menus, menuDesc } = await req.json().catch(() => ({}));
          const name = slugify(String(raw || title || '')).replace(/\./g, '-');
          if (!name) return fail('Bitte einen Namen für die Seite angeben');
          const parentOk = typeof parent === 'string' && SLUG.test(parent) && parent !== (proj.pages?.home || 'startseite') && existsSync(join(dir, `${parent}.json`));
          // Unterseiten liegen im Ordner der Elternseite (childPath, sonst ihr Slug) → Adresse /<ordner>/<name>/
          let folder = '';
          if (parentOk) { try { const pd = JSON.parse(readFileSync(join(dir, `${parent}.json`), 'utf8')); folder = typeof pd.childPath === 'string' && SLUG.test(pd.childPath) ? pd.childPath : parent; } catch { folder = parent; } }
          const slug = folder ? `${folder}/${name}` : name;
          const abs = join(dir, `${slug}.json`);
          if (existsSync(abs)) return fail('Eine Seite mit dieser Adresse gibt es schon');
          if (folder) mkdirSync(join(dir, folder), { recursive: true });
          // Grundlage: Kopie einer Seite (from), eine Vorlage (template) oder die Standard-Vorlage
          let tpl: any;
          if (typeof from === 'string' && PAGE_SLUG.test(from) && existsSync(join(dir, `${from}.json`))) tpl = JSON.parse(readFileSync(join(dir, `${from}.json`), 'utf8'));
          else tpl = loadTemplate(proj, typeof template === 'string' ? template : '_leer')?.page;
          if (!tpl) return fail('Vorlage nicht gefunden', 404);
          delete tpl.parent; delete tpl.childPath; delete tpl.label; delete tpl.description;
          tpl.seo ??= { title: '', description: '' };
          tpl.sections ??= [];
          if (parentOk) tpl.parent = parent;
          // Vorlagen: Platzhalter [Leistung] durch den Seitennamen ersetzen, eigene Seite nicht unter „Weitere Leistungen“
          const filled = !!title && !from && JSON.stringify(tpl).includes('[Leistung]');
          if (filled) tpl = JSON.parse(JSON.stringify(tpl).replaceAll('[Leistung]', JSON.stringify(String(title)).slice(1, -1)));
          for (const b of tpl.sections ?? []) if (b?._block === 'verwandte' && Array.isArray(b.items)) b.items = b.items.filter((i: any) => i?.href !== `/${slug}/`);
          tpl.seo.updated = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
          if (title && !filled) {
            tpl.seo.title = tpl.seo.title?.includes('|') ? `${title} | ${tpl.seo.title.split(' | ').slice(1).join(' | ')}` : String(title);
            const head = tpl.sections?.find((s: any) => s._block === 'seitenkopf');
            if (head) head.title = String(title);
          }
          writeAtomic(abs, JSON.stringify(tpl, null, 2) + '\n');
          markDirty();
          if (Array.isArray(menus) && menus.length) menuSet(proj, slug, true, menus.map(String), { title: String(title || slug), menuDesc: String(menuDesc || '') });
          refreshRoutes();
          await Bun.sleep(400); // der Vorschau-Server soll die neue Route kennen, bevor die Vorschau sie lädt
          return json({ slug, path: `${coll.path}/${slug}.json` });
        }
        if (req.method === 'DELETE') {
          const slug = url.searchParams.get('slug') || '';
          if (!PAGE_SLUG.test(slug) || slug === (proj.pages?.home || 'startseite')) return fail('Diese Seite kann nicht gelöscht werden');
          const abs = join(dir, `${slug}.json`);
          if (!existsSync(abs)) return fail('Seite nicht gefunden', 404);
          const trash = join(DATA, 'papierkorb');
          mkdirSync(trash, { recursive: true });
          renameSync(abs, join(trash, `${slug.replace('/', '__')}-${Date.now()}.json`));
          try { menuSet(proj, slug, false, null); } catch {} // keine toten Links in der Navigation
          refreshRoutes();
          markDirty();
          return json({ ok: true });
        }
      }

      // Beispielinhalte je Abschnittstyp: erstes Vorkommen auf der Website (Startseite zuerst), sonst aus Vorlagen.
      // Neue Abschnitte starten damit statt leer – die Redaktion passt nur noch an.
      if (p === '/api/blocks/examples' && req.method === 'GET') {
        const proj = loadProject();
        const coll = flatEntries(loadSchema().content).find((e) => e.name === (proj.pages?.collection || 'seiten') && e.type === 'collection');
        const out: Record<string, unknown> = {};
        const filled = (b: any) => Object.entries(b).some(([k, v]) => k !== '_block' && (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.length : v && typeof v === 'object'));
        const take = (page: any) => { for (const b of page?.sections || []) if (b?._block && !(b._block in out) && filled(b)) out[b._block] = b; };
        if (coll?.path) {
          const dir = join(ROOT, coll.path);
          const home = `${proj.pages?.home || 'startseite'}.json`;
          for (const f of pageFiles(dir).sort((a, b) => Number(b === home) - Number(a === home))) { try { take(JSON.parse(readFileSync(join(dir, f), 'utf8'))); } catch {} }
        }
        for (const t of listTemplates(proj)) take(t.page);
        return json(out);
      }

      // Navigation: verfügbare Menüs; Seite in ein Menü aufnehmen / daraus entfernen
      if (p === '/api/menus' && req.method === 'GET') return json(loadMenus(loadProject()).map(({ id, label, usesDesc, mega }) => ({ id, label, usesDesc, mega })));
      if (p === '/api/menu' && req.method === 'POST') {
        const proj = loadProject();
        const { slug, id, on, title, menuDesc } = await req.json().catch(() => ({}));
        if (typeof slug !== 'string' || !PAGE_SLUG.test(slug) || typeof id !== 'string') return fail('Ungültige Angaben');
        if (!menuSet(proj, slug, !!on, [id], { title: String(title || slug), menuDesc: String(menuDesc || '') })) return fail('Menü nicht gefunden', 404);
        return json({ ok: true });
      }

      // Seitenvorlagen: auflisten, aus einer Seite speichern, löschen
      if (p === '/api/templates') {
        const proj = loadProject();
        if (req.method === 'GET') return json(listTemplates(proj).map(({ id, label, description, custom, page }) => ({ id, label, description, custom, parent: page.parent, blocks: (page.sections || []).map((b: any) => b._block) })));
        if (req.method === 'POST') {
          const { label, description, from, replace } = await req.json().catch(() => ({}));
          const id = slugify(String(label || '')).replace(/\./g, '-');
          if (!id || !SLUG.test(id)) return fail('Bitte einen Namen für die Vorlage angeben');
          const coll = flatEntries(loadSchema().content).find((e) => e.name === (proj.pages?.collection || 'seiten') && e.type === 'collection');
          const src = coll?.path && typeof from === 'string' && PAGE_SLUG.test(from) ? join(ROOT, coll.path, `${from}.json`) : '';
          if (!src || !existsSync(src)) return fail('Seite nicht gefunden', 404);
          const abs = join(TPL_DIR, `${id}.json`);
          if (existsSync(abs) && !replace) return fail('Eine Vorlage mit diesem Namen gibt es schon', 409);
          const page = JSON.parse(readFileSync(src, 'utf8'));
          mkdirSync(TPL_DIR, { recursive: true });
          writeAtomic(abs, JSON.stringify({ label: String(label).trim(), description: String(description || '').trim(), ...page }, null, 2) + '\n');
          return json({ id });
        }
        if (req.method === 'DELETE') {
          const id = url.searchParams.get('id') || '';
          const abs = join(TPL_DIR, `${id}.json`);
          if (!SLUG.test(id) || !existsSync(abs)) return fail('Vorlage nicht gefunden', 404);
          const trash = join(DATA, 'papierkorb');
          mkdirSync(trash, { recursive: true });
          renameSync(abs, join(trash, `vorlage-${id}-${Date.now()}.json`));
          return json({ ok: true });
        }
      }

      // Bilder
      if (p === '/api/media') {
        const media = mediaEntries(loadSchema());
        const files = media.flatMap((m) => walk(join(ROOT, m.input))
          .filter((f) => IMAGE_EXT.includes(extname(f).toLowerCase()))
          .map((f) => {
            const rel = relative(join(ROOT, m.input), f).split(sep).join('/');
            return { media: m.name, path: `${m.output.replace(/\/$/, '')}/${rel}`, file: relative(ROOT, f).split(sep).join('/'), size: statSync(f).size, mtime: statSync(f).mtimeMs };
          }));
        files.sort((a, b) => b.mtime - a.mtime);
        return json(files);
      }
      if (p === '/api/media/file') {
        const rel = url.searchParams.get('path') || '';
        const abs = resolve(ROOT, rel);
        const ok = mediaEntries(loadSchema()).some((m) => inside(join(ROOT, m.input), abs));
        if (!ok || !IMAGE_EXT.includes(extname(abs).toLowerCase()) || !existsSync(abs)) return fail('Bild nicht gefunden', 404);
        return new Response(Bun.file(abs), { headers: { 'cache-control': 'private, max-age=60' } });
      }
      if (p === '/api/media/upload' && req.method === 'POST') {
        const form = await req.formData().catch(() => null);
        const file = form?.get('file');
        const mediaName = String(form?.get('media') || '');
        const media = mediaEntries(loadSchema());
        const m = media.find((x) => x.name === mediaName) || media[0];
        if (!m) return fail('Kein Medienordner im Schema');
        if (!(file instanceof File)) return fail('Keine Datei');
        if (file.size > MAX_UPLOAD) return fail('Datei ist größer als 20 MB');
        const ext = extname(file.name).toLowerCase();
        if (!IMAGE_EXT.includes(ext) || !file.type.startsWith('image/')) return fail('Nur JPG, PNG, WebP oder AVIF');
        const base = slugify(file.name.slice(0, -ext.length)) || 'bild';
        const dir = join(ROOT, m.input, 'uploads');
        let name = `${base}${ext}`, i = 2;
        while (existsSync(join(dir, name))) name = `${base}-${i++}${ext}`;
        writeAtomic(join(dir, name), new Uint8Array(await file.arrayBuffer()));
        // Vorschau (astro dev) bemerkt neue Dateien im Bild-Glob nicht immer – Bild-Modul neu einlesen lassen
        const helper = join(ROOT, 'src', 'lib', 'images.ts');
        if (existsSync(helper)) { const now = new Date(); utimesSync(helper, now, now); }
        return json({ path: `${m.output.replace(/\/$/, '')}/uploads/${name}` });
      }

      if (p === '/api/status') {
        return json({ dirty: isDirty(), publishing, lastPublish, previewReady, git: USE_GIT });
      }
      if (p === '/api/publish' && req.method === 'POST') {
        if (publishing) return fail('Wird bereits veröffentlicht', 409);
        const r = await publish();
        return r.ok ? json(r) : json({ error: 'Der Build ist fehlgeschlagen. Die Live-Seite ist unverändert.', log: r.log }, 500);
      }
      if (p === '/api/discard' && req.method === 'POST') {
        if (publishing) return fail('Bitte warten, bis das Veröffentlichen fertig ist', 409);
        discard();
        return json({ ok: true });
      }
      return fail('Unbekannt', 404);
    }

    if (p.startsWith('/__preview/') || p === '/__preview') {
      if (!authed) return new Response('Nicht angemeldet', { status: 401 });
      return proxyPreview(req, url);
    }
    // Vite-Module der Vorschau (/@vite/…, /@fs/…, /src/…) kommen ohne Präfix – an der Herkunft erkennbar
    const ref = req.headers.get('referer') || '';
    if (authed && (/^\/(@vite|@id|@fs|src|node_modules|\.astro)\//.test(p) || ref.includes('/__preview'))) return proxyPreview(req, url);
    return serveUi(p);
  },
});

console.log(`CMS läuft auf http://${HOST}:${PORT} (Projekt: ${ROOT})`);
