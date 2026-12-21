import * as React from 'react';
import { ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ImageField } from './ImageField';
import { SortableList, useListIds } from './Sortable';
import { BlockList } from './Blocks';
import { emptyValue, labelOf, listOpts, resolve, summary, type Field } from '@/lib/schema';
import { cn } from '@/lib/utils';
import { PagesContext, isLinkField } from '@/lib/pages';

type Obj = Record<string, unknown>;

/** Beschreibung mit einfachem Inline-Markdown (`code`, **fett**) */
export function Hint({ text }: { text?: string }) {
  if (!text) return null;
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <p className="text-muted-foreground text-xs leading-relaxed">
      {parts.map((p, i) => p.startsWith('`') ? <code key={i} className="bg-muted rounded px-1 py-0.5 text-[11px]">{p.slice(1, -1)}</code>
        : p.startsWith('**') ? <strong key={i} className="text-foreground font-medium">{p.slice(2, -2)}</strong> : p)}
    </p>
  );
}

export function Fields({ fields, value, onChange }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void }) {
  return (
    <div className="flex flex-col gap-5">
      {fields.map((raw) => {
        const f = resolve(raw);
        if (f.hidden) return null;
        return (
          <FieldRow key={f.name} field={f} value={value?.[f.name]} onChange={(v) => onChange({ ...value, [f.name]: v })} />
        );
      })}
    </div>
  );
}

function FieldRow({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const id = React.useId();
  const f = field;
  // Blöcke (Abschnitte) haben eine eigene Darstellung
  if (f.type === 'block') return <BlockList field={f} value={(value as Obj[]) || []} onChange={onChange} />;
  if (f.list) {
    return (
      <div className="flex flex-col gap-2">
        <FieldLabel field={f} />
        {f.type === 'object'
          ? <ObjectList field={f} value={(value as Obj[]) || []} onChange={onChange} />
          : <PrimitiveList field={f} value={(value as unknown[]) || []} onChange={onChange} />}
      </div>
    );
  }
  if (f.type === 'object') {
    return (
      <fieldset className="flex flex-col gap-4 rounded-lg border p-4">
        <legend className="-ml-1 px-1 text-sm font-medium">{labelOf(f)}</legend>
        <Hint text={f.description} />
        <Fields fields={f.fields || []} value={(value as Obj) || {}} onChange={onChange} />
      </fieldset>
    );
  }
  if (f.type === 'boolean') {
    return (
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1"><Label htmlFor={id}>{labelOf(f)}</Label><Hint text={f.description} /></div>
        <Switch id={id} checked={!!value} onCheckedChange={onChange} disabled={f.readonly} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel field={f} htmlFor={id} />
      <Control id={id} field={f} value={value} onChange={onChange} />
    </div>
  );
}

function FieldLabel({ field, htmlFor }: { field: Field; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={htmlFor}>
        {labelOf(field)}
        {field.required && <span className="text-destructive">*</span>}
      </Label>
      <Hint text={field.description} />
    </div>
  );
}

const isHex = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

function Control({ id, field: f, value, onChange }: { id?: string; field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const v = value ?? '';
  switch (f.type) {
    case 'text':
    case 'rich-text':
      return <Textarea id={id} value={String(v)} readOnly={f.readonly} onChange={(e) => onChange(e.target.value)} className="min-h-20" />;
    case 'number':
      return <Input id={id} type="number" value={v === '' ? '' : Number(v)} readOnly={f.readonly} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'image':
      return <ImageField value={String(v)} onChange={onChange} media={typeof f.options?.media === 'string' ? f.options.media : undefined} />;
    case 'select': {
      const opts = (f.options?.values || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o.value, label: o.label || o.value }));
      return (
        <Select value={String(v)} onValueChange={onChange} disabled={f.readonly}>
          <SelectTrigger id={id}><SelectValue placeholder="Bitte wählen" /></SelectTrigger>
          <SelectContent>{opts.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
      );
    }
    default:
      // Farbfelder: kleine Farbfläche neben dem Hex-Wert
      if (isHex(v) || f.name === 'color') {
        return (
          <div className="flex gap-2">
            <label className="relative size-9 shrink-0 overflow-hidden rounded-md border" style={{ background: isHex(v) ? String(v) : undefined }}>
              <input type="color" value={isHex(v) ? String(v) : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Farbe wählen" />
            </label>
            <Input id={id} value={String(v)} readOnly={f.readonly} onChange={(e) => onChange(e.target.value)} />
          </div>
        );
      }
      if (isLinkField(f.name)) return <LinkInput id={id} value={String(v)} readOnly={f.readonly} onChange={onChange} />;
      return <Input id={id} value={String(v).replace(/­/g, '')} readOnly={f.readonly} onChange={(e) => onChange(e.target.value)} />;
  }
}

// Link: Seite aus dem Dropdown wählen oder eigene Adresse/Anker (#…, https://…, tel:…) eintippen
function LinkInput({ id, value, readOnly, onChange }: { id?: string; value: string; readOnly?: boolean; onChange: (v: string) => void }) {
  const pages = React.useContext(PagesContext);
  const norm = (u: string) => u.split('#')[0].replace(/\/?$/, '/');
  const hit = pages.find((p) => value && norm(value) === p.url && !value.includes('#'));
  const label = (p: (typeof pages)[number]) => (p.home ? 'Startseite' : p.title);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <Input id={id} value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} placeholder="/seite/ oder https://…" className="min-w-0 flex-1" />
        <Select value={hit ? hit.url : ''} onValueChange={onChange} disabled={readOnly || pages.length === 0}>
          <SelectTrigger className="w-auto shrink-0" aria-label="Seite auswählen"><SelectValue placeholder="Seite wählen" /></SelectTrigger>
          <SelectContent align="end">
            {pages.map((p) => (
              <SelectItem key={p.slug} value={p.url}>{label(p)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {hit && <p className="text-muted-foreground text-xs">Verknüpft mit der Seite „{label(hit)}“.</p>}
    </div>
  );
}

// ---------- Listen einfacher Werte (z. B. Karten-Texte) ----------
function PrimitiveList({ field, value, onChange }: { field: Field; value: unknown[]; onChange: (v: unknown[]) => void }) {
  const { ids, move, insert, remove } = useListIds(value.length);
  const { max } = listOpts(field);
  const single = { ...field, list: false };
  return (
    <div className="flex flex-col gap-1.5">
      <SortableList items={value} ids={ids} onMove={(a, b) => { move(a, b); const n = [...value]; n.splice(b, 0, n.splice(a, 1)[0]); onChange(n); }}>
        {(item, i, handle) => (
          <div className="bg-background flex items-start gap-1">
            <div className="pt-1">{handle}</div>
            <div className="flex-1"><Control field={single} value={item} onChange={(v) => { const n = [...value]; n[i] = v; onChange(n); }} /></div>
            <IconButton label="Entfernen" onClick={() => { remove(i); onChange(value.filter((_, k) => k !== i)); }}><Trash2 /></IconButton>
          </div>
        )}
      </SortableList>
      <div>
        <Button type="button" variant="outline" size="sm" disabled={max !== undefined && value.length >= max} onClick={() => { insert(value.length); onChange([...value, emptyValue(field, true)]); }}>
          <Plus /> Hinzufügen
        </Button>
      </div>
    </div>
  );
}

// ---------- Listen von Objekten (z. B. FAQ, Team, Branchen) ----------
function ObjectList({ field, value, onChange }: { field: Field; value: Obj[]; onChange: (v: Obj[]) => void }) {
  const { ids, move, insert, remove } = useListIds(value.length);
  const [open, setOpen] = React.useState<string | null>(null);
  const { max } = listOpts(field);
  const sub = field.fields || [];
  return (
    <div className="flex flex-col gap-1.5">
      <SortableList items={value} ids={ids} onMove={(a, b) => { move(a, b); const n = [...value]; n.splice(b, 0, n.splice(a, 1)[0]); onChange(n); }}>
        {(item, i, handle, dragging) => {
          const isOpen = open === ids[i];
          return (
            <div className={cn('bg-background rounded-lg border', dragging && 'shadow-lg')}>
              <div className="flex items-center gap-1 p-1">
                {handle}
                <button type="button" onClick={() => setOpen(isOpen ? null : ids[i])} className="hover:bg-accent flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm">
                  <ChevronRight className={cn('text-muted-foreground size-4 shrink-0 transition-transform', isOpen && 'rotate-90')} />
                  <span className="truncate">{summary(item, sub) || <span className="text-muted-foreground">Neuer Eintrag</span>}</span>
                </button>
                <IconButton label="Duplizieren" onClick={() => { insert(i + 1); const n = [...value]; n.splice(i + 1, 0, structuredClone(item)); onChange(n); }}><Copy /></IconButton>
                <IconButton label="Entfernen" onClick={() => { remove(i); onChange(value.filter((_, k) => k !== i)); }}><Trash2 /></IconButton>
              </div>
              {isOpen && <div className="border-t p-4"><Fields fields={sub} value={item} onChange={(v) => { const n = [...value]; n[i] = v; onChange(n); }} /></div>}
            </div>
          );
        }}
      </SortableList>
      <div>
        <Button type="button" variant="outline" size="sm" disabled={max !== undefined && value.length >= max} onClick={() => {
          const id = insert(value.length);
          onChange([...value, emptyValue(field, true) as Obj]);
          setOpen(id);
        }}>
          <Plus /> Hinzufügen
        </Button>
      </div>
    </div>
  );
}

export function IconButton({ label, onClick, children, className }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} className={cn('text-muted-foreground hover:text-foreground', className)}>{children}</Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
