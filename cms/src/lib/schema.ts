// Schema aus .pages.yml (Pages-CMS-Format): Komponenten auflösen, Standardwerte, Zusammenfassungen.
export type Field = {
  name: string;
  label?: string;
  type?: string;
  component?: string;
  description?: string;
  required?: boolean;
  hidden?: boolean;
  readonly?: boolean;
  default?: unknown;
  list?: boolean | { min?: number; max?: number; collapsible?: boolean };
  fields?: Field[];
  blocks?: Field[];
  blockKey?: string;
  options?: { values?: (string | { value: string; label?: string })[]; media?: string | false; [k: string]: unknown };
};
export type Entry = { name: string; label?: string; type: 'file' | 'collection' | 'group'; path?: string; list?: boolean; fields?: Field[]; items?: Entry[] };
export type Schema = { components?: Record<string, Omit<Field, 'name'>>; content: Entry[]; media?: unknown };
export type BlockRule = { max?: number; first?: boolean };
export type Project = { name?: string; pages?: { collection?: string; home?: string; order?: string[] }; blocks?: Record<string, BlockRule>; preview?: Record<string, string>; megaMenu?: MegaMenu };
export type MegaMenu = { label?: string; parent: string };

let components: Schema['components'] = {};
export function setComponents(c: Schema['components']) { components = c || {}; }

export function resolve(f: Field): Field {
  if (!f.component) return f;
  const base = components?.[f.component];
  if (!base) return { ...f, type: 'string' };
  const { component, ...rest } = f;
  return { ...base, ...rest, label: f.label ?? base.label, name: f.name } as Field;
}

export const isList = (f: Field) => !!f.list;
export const listOpts = (f: Field) => (typeof f.list === 'object' ? f.list : {});
export const labelOf = (f: Field) => f.label || f.name;

export function emptyValue(f: Field, single = false): unknown {
  const r = resolve(f);
  if (!single && r.list) return [];
  if (r.default !== undefined) return structuredClone(r.default);
  switch (r.type) {
    case 'object': return Object.fromEntries((r.fields || []).map((s) => [s.name, emptyValue(s)]));
    case 'number': return 0;
    case 'boolean': return false;
    case 'select': return '';
    default: return '';
  }
}
export function emptyBlock(block: Field, key = '_block') {
  const r = resolve(block);
  return { [key]: block.name, ...Object.fromEntries((r.fields || []).map((s) => [s.name, emptyValue(s)])) };
}

/** Kurztext für eingeklappte Listeneinträge: erster ausgefüllter Text */
export function summary(value: unknown, fields?: Field[]): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const v = value as Record<string, unknown>;
  const order = fields?.map((f) => f.name) || Object.keys(v);
  for (const k of order) {
    const x = v[k];
    if (typeof x === 'string' && x.trim() && !x.startsWith('src/') && !k.startsWith('_')) return x.replace(/­/g, '');
  }
  return '';
}
