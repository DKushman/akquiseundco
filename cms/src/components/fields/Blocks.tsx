import * as React from 'react';
import { ChevronRight, Copy, Plus, Trash2, ArrowUp, ArrowDown, LayoutTemplate } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Fields, Hint, IconButton } from './Fields';
import { SortableList, useListIds } from './Sortable';
import { emptyBlock, labelOf, resolve, summary, type BlockRule, type Field } from '@/lib/schema';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

// Beispielinhalte je Abschnittstyp (vom Server, einmal pro Sitzung geladen): neue Abschnitte starten gefüllt
let examples: Promise<Record<string, Obj>> | null = null;
const loadExamples = () => (examples ??= api.get<Record<string, Obj>>('/api/blocks/examples').catch(() => { examples = null; return {}; }));

type Obj = Record<string, unknown>;

/** Verbindung zwischen Abschnittsliste und Live-Vorschau (Auswahl in beide Richtungen) */
export const SectionContext = React.createContext<{
  selected: number;
  select: (i: number, opts?: { scroll?: boolean }) => void;
  rules: Record<string, BlockRule>;
}>({ selected: -1, select: () => {}, rules: {} });

export function BlockList({ field, value, onChange }: { field: Field; value: Obj[]; onChange: (v: Obj[]) => void }) {
  const [ex, setEx] = React.useState<Record<string, Obj>>({});
  React.useEffect(() => { loadExamples().then(setEx); }, []);
  const key = field.blockKey || '_block';
  const blocks = field.blocks || [];
  const byName = Object.fromEntries(blocks.map((b) => [b.name, resolve(b)]));
  const { selected, select, rules } = React.useContext(SectionContext);
  const { ids, move, insert, remove } = useListIds(value.length);
  const [adding, setAdding] = React.useState<number | null>(null);
  const [confirm, setConfirm] = React.useState<number | null>(null);
  const refs = React.useRef<(HTMLDivElement | null)[]>([]);

  // Wird ein Abschnitt in der Vorschau angeklickt, im Editor dorthin scrollen
  React.useEffect(() => {
    if (selected >= 0) refs.current[selected]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  const count = (name: string) => value.filter((b) => b[key] === name).length;
  const canAdd = (name: string, at: number) => {
    const r = rules[name] || {};
    if (r.max !== undefined && count(name) >= r.max) return false;
    if (r.first && at !== 0) return false;
    const firstRule = value[0] && rules[String(value[0][key])]?.first;
    if (at === 0 && firstRule && !r.first) return false; // nichts vor einen festen Kopfbereich
    return true;
  };
  const canMove = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return false;
    const a = rules[String(value[from][key])] || {}, b = rules[String(value[to][key])] || {};
    return !a.first && !b.first;
  };
  const apply = (n: Obj[], nextSel = selected) => { onChange(n); if (nextSel !== selected) select(nextSel); };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{labelOf(field)}</h3>
        <span className="text-muted-foreground text-xs">{value.length} Abschnitte</span>
      </div>

      <SortableList items={value} ids={ids} onMove={(a, b) => {
        if (!canMove(a, b)) return;
        move(a, b);
        const n = [...value]; n.splice(b, 0, n.splice(a, 1)[0]);
        apply(n, selected === a ? b : selected);
      }}>
        {(item, i, handle, dragging) => {
          const name = String(item[key]);
          const def = byName[name];
          const open = selected === i;
          const fixed = !!rules[name]?.first;
          return (
            <div ref={(el) => { refs.current[i] = el; }} className={cn('bg-background rounded-lg border transition-shadow', open && 'border-brand ring-brand/30 ring-2', dragging && 'shadow-lg')}>
              <div className="flex items-center gap-1 p-1">
                {fixed ? <span className="size-7 shrink-0" /> : handle}
                <button type="button" onClick={() => select(open ? -1 : i, { scroll: true })} className="hover:bg-accent flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left">
                  <ChevronRight className={cn('text-muted-foreground size-4 shrink-0 transition-transform', open && 'rotate-90')} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{def ? labelOf(def) : name}</span>
                    <span className="text-muted-foreground block truncate text-xs">{summary(item, def?.fields) || '—'}</span>
                  </span>
                </button>
                {!fixed && <IconButton label="Nach oben" onClick={() => canMove(i, i - 1) && (move(i, i - 1), apply(swap(value, i, i - 1), open ? i - 1 : selected))}><ArrowUp /></IconButton>}
                {!fixed && <IconButton label="Nach unten" onClick={() => canMove(i, i + 1) && (move(i, i + 1), apply(swap(value, i, i + 1), open ? i + 1 : selected))}><ArrowDown /></IconButton>}
                {canAdd(name, i + 1) && <IconButton label="Duplizieren" onClick={() => { insert(i + 1); const n = [...value]; n.splice(i + 1, 0, structuredClone(item)); apply(n, i + 1); }}><Copy /></IconButton>}
                <IconButton label="Löschen" onClick={() => setConfirm(i)} className="hover:text-destructive"><Trash2 /></IconButton>
              </div>
              {open && def && (
                <div className="flex flex-col gap-4 border-t p-4">
                  <Hint text={def.description} />
                  <Fields fields={def.fields || []} value={item} onChange={(v) => { const n = [...value]; n[i] = { [key]: name, ...v }; onChange(n); }} />
                </div>
              )}
              {!def && open && <p className="text-muted-foreground border-t p-4 text-sm">Unbekannter Abschnitt „{name}“ – im Schema nicht definiert.</p>}
            </div>
          );
        }}
      </SortableList>

      <Button type="button" variant="outline" className="border-dashed" onClick={() => setAdding(selected >= 0 ? selected + 1 : value.length)}>
        <Plus /> Abschnitt hinzufügen
      </Button>

      <Dialog open={adding !== null} onOpenChange={(o) => !o && setAdding(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Abschnitt hinzufügen</DialogTitle>
            <DialogDescription>
              {adding !== null && adding < value.length ? `Wird nach „${labelOf(byName[String(value[adding - 1]?.[key])] || { name: '' })}“ eingefügt.` : 'Wird am Ende der Seite eingefügt.'} Er startet mit den Inhalten, die schon auf der Website stehen – du änderst sie danach direkt.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            {blocks.map((b) => {
              const d = byName[b.name];
              const at = adding ?? value.length;
              const ok = canAdd(b.name, at);
              return (
                <button
                  key={b.name}
                  type="button"
                  disabled={!ok}
                  onClick={() => { insert(at); const n = [...value]; n.splice(at, 0, { ...emptyBlock(b, key), ...structuredClone(ex[b.name] || {}), [key]: b.name }); apply(n, at); setAdding(null); }}
                  className="hover:bg-accent flex gap-3 rounded-lg border p-3 text-left disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <LayoutTemplate className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{labelOf(d)}</span>
                    <span className="text-muted-foreground block text-xs leading-snug">
                      {!ok ? (rules[b.name]?.first ? 'Nur ganz oben möglich' : 'Schon auf der Seite') : (d.description || ' ')}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Abschnitt löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              „{confirm !== null ? labelOf(byName[String(value[confirm]?.[key])] || { name: String(value[confirm]?.[key]) }) : ''}“ wird aus der Seite entfernt. Bis zum Veröffentlichen kannst du alle Änderungen noch verwerfen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90 text-white" onClick={() => {
              if (confirm === null) return;
              remove(confirm);
              apply(value.filter((_, k) => k !== confirm), -1);
              setConfirm(null);
            }}>Löschen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function swap<T>(arr: T[], a: number, b: number) {
  const n = [...arr];
  [n[a], n[b]] = [n[b], n[a]];
  return n;
}
