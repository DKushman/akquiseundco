import * as React from 'react';
import { ImageIcon, Upload, X, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, mediaUrl, type MediaFile } from '@/lib/api';
import { cn } from '@/lib/utils';

// Gespeichert wird der Pfad wie in .pages.yml (output + Datei), z. B. "src/assets/uploads/foto.jpg"
const fileOf = (path: string, list: MediaFile[]) => list.find((m) => m.path === path)?.file ?? path;

export function ImageField({ value, onChange, media }: { value: string; onChange: (v: string) => void; media?: string }) {
  const [open, setOpen] = React.useState(false);
  const [list, setList] = React.useState<MediaFile[]>([]);
  React.useEffect(() => { api.get<MediaFile[]>('/api/media').then(setList).catch(() => {}); }, [open]);
  const name = value ? value.split('/').pop() : '';

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-muted hover:ring-ring/40 relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border hover:ring-2"
        aria-label="Bild auswählen"
      >
        {value ? <img src={mediaUrl(fileOf(value, list))} alt="" className="absolute inset-0 size-full object-cover" /> : <ImageIcon className="text-muted-foreground size-5" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{name || <span className="text-muted-foreground">Kein Bild</span>}</p>
        <div className="mt-1 flex gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>{value ? 'Ändern' : 'Bild wählen'}</Button>
          {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}><X /> Entfernen</Button>}
        </div>
      </div>
      <MediaDialog open={open} onOpenChange={setOpen} media={media} selected={value} list={list} setList={setList} onPick={(p) => { onChange(p); setOpen(false); }} />
    </div>
  );
}

/** Bildauswahl ohne Feld – z. B. für Klicks auf Bilder in der Vorschau */
export function MediaPicker({ open, onOpenChange, selected, onPick, media }: { open: boolean; onOpenChange: (o: boolean) => void; selected: string; onPick: (path: string) => void; media?: string }) {
  const [list, setList] = React.useState<MediaFile[]>([]);
  React.useEffect(() => { if (open) api.get<MediaFile[]>('/api/media').then(setList).catch(() => {}); }, [open]);
  return <MediaDialog open={open} onOpenChange={onOpenChange} media={media} selected={selected} list={list} setList={setList} onPick={onPick} />;
}

function MediaDialog({ open, onOpenChange, media, selected, list, setList, onPick }: {
  open: boolean; onOpenChange: (o: boolean) => void; media?: string; selected: string;
  list: MediaFile[]; setList: (l: MediaFile[]) => void; onPick: (path: string) => void;
}) {
  const [q, setQ] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const shown = list.filter((m) => (!media || m.media === media) && m.path.toLowerCase().includes(q.toLowerCase()));

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      let last = '';
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', f);
        if (media) fd.append('media', media);
        last = (await api.post<{ path: string }>('/api/media/upload', fd)).path;
      }
      setList(await api.get<MediaFile[]>('/api/media'));
      toast.success(files.length > 1 ? `${files.length} Bilder hochgeladen` : 'Bild hochgeladen');
      if (files.length === 1) onPick(last);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bild auswählen</DialogTitle>
          <DialogDescription>Neues Bild hochladen oder ein vorhandenes wählen. Bilder werden beim Veröffentlichen automatisch verkleinert und optimiert.</DialogDescription>
        </DialogHeader>
        <div
          className="flex flex-col gap-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
        >
          <div className="flex gap-2">
            <Input placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button type="button" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Upload />} Hochladen
            </Button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} />
          </div>
          <div className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-auto sm:grid-cols-4">
            {shown.map((m) => (
              <button
                key={m.file}
                type="button"
                onClick={() => onPick(m.path)}
                className={cn('group bg-muted relative aspect-[4/3] overflow-hidden rounded-md border text-left', selected === m.path && 'ring-primary ring-2')}
              >
                <img src={mediaUrl(m.file)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-[11px] text-white">{m.path.split('/').pop()}</span>
                {selected === m.path && <span className="bg-primary text-primary-foreground absolute top-1.5 right-1.5 rounded-full p-0.5"><Check className="size-3" /></span>}
              </button>
            ))}
            {!shown.length && <p className="text-muted-foreground col-span-full py-10 text-center text-sm">Keine Bilder gefunden. Zum Hochladen Dateien hierher ziehen.</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
