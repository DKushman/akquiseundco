import * as React from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

let seq = 0;
const nextId = () => `i${++seq}`;

/** Stabile Schlüssel für Listen ohne eigene IDs (Reihenfolge wird beim Verschieben mitgeführt) */
export function useListIds(length: number) {
  const ref = React.useRef<string[]>([]);
  if (ref.current.length !== length) {
    const ids = ref.current.slice(0, length);
    while (ids.length < length) ids.push(nextId());
    ref.current = ids;
  }
  return {
    ids: ref.current,
    move(from: number, to: number) { ref.current = arrayMove(ref.current, from, to); },
    insert(at: number) { const id = nextId(); ref.current = [...ref.current.slice(0, at), id, ...ref.current.slice(at)]; return id; },
    remove(at: number) { ref.current = ref.current.filter((_, i) => i !== at); },
  };
}

export type HandleProps = React.HTMLAttributes<HTMLButtonElement>;

export function SortableList<T>({ items, ids, onMove, children }: {
  items: T[];
  ids: string[];
  onMove: (from: number, to: number) => void;
  children: (item: T, index: number, handle: React.ReactNode, dragging: boolean) => React.ReactNode;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    onMove(ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((item, i) => (
          <SortableRow key={ids[i]} id={ids[i]}>
            {(handle, dragging) => children(item, i, handle, dragging)}
          </SortableRow>
        ))}
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, children }: { id: string; children: (handle: React.ReactNode, dragging: boolean) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label="Verschieben"
      className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn('relative', isDragging && 'z-10')}>
      {children(handle, isDragging)}
    </div>
  );
}
