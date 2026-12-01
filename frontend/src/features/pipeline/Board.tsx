import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Deal } from "../../api/types";
import { todayIso } from "../../lib/dates";
import { usd, usdShort } from "../../lib/money";
import { isClosed, stageInfo, STAGES, type Stage } from "../../lib/stages";
import { useDealDialogs } from "../deals/DealDialogs";
import { useMoveDeal } from "./api";
import { dropIndex, isVisible, type Board as BoardData, type Column, type Filters } from "./boardState";
import { CardBody, RowBody, SortableCard, SortableRow } from "./Cards";

type Items = Record<Stage, number[]>;

const columnId = (stage: Stage) => `column:${stage}`;

function visibleItems(board: BoardData, filters: Filters, today: string): Items {
  const items = {} as Items;
  for (const c of board.columns) items[c.stage] = c.deals.filter((d) => isVisible(d, filters, today)).map((d) => d.id);
  return items;
}

function ColumnHeader({ column, onAdd }: { column: Column; onAdd: () => void }) {
  const s = stageInfo(column.stage);
  const closed = isClosed(column.stage);
  const light = s.onColor === "#fff";
  return (
    <div className="rounded-xl px-4 py-3.5" style={{ background: s.color, color: s.onColor }} data-testid={`column-header-${column.stage}`}>
      <div className="flex items-center justify-between gap-2 text-[15px] font-bold">
        <span>{s.label}</span>
        <span className="flex items-center gap-1.5">
          <span
            className="num rounded-full px-2.5 py-px text-[12px] font-semibold"
            style={{ background: light ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.45)" }}
            aria-label={`${column.count} deals`}
          >
            {column.count}
          </span>
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Add deal in ${s.label}`}
            className="grid h-6 w-6 place-items-center rounded-full hover:bg-white/30"
          >
            <Plus size={15} />
          </button>
        </span>
      </div>
      <div className="num mt-2 text-[19px] font-semibold tracking-tight" data-testid="column-value">
        {closed ? usdShort(column.value_cents) : usd(column.value_cents)}
      </div>
      <div className="num text-[12px] opacity-85" data-testid="column-expected">
        {closed ? "All closed deals" : `Expected ${usd(column.expected_cents)} · ${column.probability}%`}
      </div>
    </div>
  );
}

function DropArea({ stage, ids, children, closed }: { stage: Stage; ids: number[]; children: React.ReactNode; closed: boolean }) {
  // The whole column is a drop target, so empty columns and gaps accept cards too.
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });
  return (
    <SortableContext id={columnId(stage)} items={ids} strategy={verticalListSortingStrategy}>
      <div
        ref={setNodeRef}
        role="list"
        aria-label={`${stageInfo(stage).label} deals`}
        className={
          closed
            ? `panel max-h-[calc(100vh-300px)] min-h-[120px] overflow-y-auto px-3.5 py-1 ${isOver ? "ring-2 ring-sea-mist" : ""}`
            : `-mx-1 flex max-h-[calc(100vh-300px)] min-h-[120px] flex-col gap-2.5 overflow-y-auto rounded-xl px-1 pt-0.5 pb-2 ${isOver ? "bg-ink/[0.04]" : ""}`
        }
      >
        {children}
      </div>
    </SortableContext>
  );
}

export function Board({ board, filters }: { board: BoardData; filters: Filters }) {
  const today = todayIso();
  const move = useMoveDeal();
  const { openAddDeal } = useDealDialogs();
  const [activeId, setActiveId] = useState<number | null>(null);
  const [items, setItems] = useState<Items>(() => visibleItems(board, filters, today));
  const byId = useMemo(() => new Map(board.columns.flatMap((c) => c.deals.map((d) => [d.id, d] as const))), [board]);

  // Follow the data, except mid-drag.
  useEffect(() => {
    if (activeId === null) setItems(visibleItems(board, filters, today));
  }, [board, filters, today, activeId]);

  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Up and down move within a column. Left and right jump to the top of the next column,
  // since the nearest-droppable rule can land back on the card's own slot.
  const coordinateGetter: KeyboardCoordinateGetter = useMemo(
    () => (event, args) => {
      if (event.code !== KeyboardCode.Left && event.code !== KeyboardCode.Right) return sortableKeyboardCoordinates(event, args);
      event.preventDefault();
      const { active, over, droppableRects } = args.context;
      const current = itemsRef.current;
      const id = over?.id ?? active;
      const stage =
        typeof id === "string" && id.startsWith("column:")
          ? (id.slice(7) as Stage)
          : (Object.keys(current) as Stage[]).find((k) => current[k].includes(Number(id)));
      const index = STAGES.findIndex((x) => x.key === stage) + (event.code === KeyboardCode.Right ? 1 : -1);
      const target = STAGES[index];
      if (!target) return undefined;
      // Measured rect, or the element itself if dnd-kit hasn't measured that column yet.
      const rect =
        droppableRects.get(columnId(target.key)) ??
        document.querySelector(`[data-testid="column-${target.key}"] [role="list"]`)?.getBoundingClientRect();
      return rect ? { x: rect.left + 4, y: rect.top + 4 } : undefined;
    },
    [],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space, KeyboardCode.Enter] },
    }),
  );

  const findStage = (id: UniqueIdentifier): Stage | undefined => {
    if (typeof id === "string" && id.startsWith("column:")) return id.slice(7) as Stage;
    return (Object.keys(items) as Stage[]).find((s) => items[s].includes(Number(id)));
  };

  function onDragStart(e: DragStartEvent) {
    setActiveId(Number(e.active.id));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = findStage(active.id);
    const to = findStage(over.id);
    if (!from || !to || from === to) return;
    setItems((prev) => {
      const id = Number(active.id);
      const target = prev[to].filter((x) => x !== id);
      let index = target.length;
      if (!String(over.id).startsWith("column:")) {
        const overIndex = target.indexOf(Number(over.id));
        const activeRect = active.rect.current.translated;
        const below = activeRect && activeRect.top > over.rect.top + over.rect.height / 2;
        index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
      }
      return { ...prev, [from]: prev[from].filter((x) => x !== id), [to]: [...target.slice(0, index), id, ...target.slice(index)] };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id);
    const deal = byId.get(id);
    setActiveId(null);
    if (!over || !deal) return;
    const to = findStage(over.id);
    if (!to) return;
    let order = items[to];
    if (!String(over.id).startsWith("column:")) {
      const oldIndex = order.indexOf(id);
      const newIndex = order.indexOf(Number(over.id));
      if (oldIndex >= 0 && newIndex >= 0 && oldIndex !== newIndex) order = arrayMove(order, oldIndex, newIndex);
    }
    if (!order.includes(id)) order = [...order, id];
    const column = board.columns.find((c) => c.stage === to)!.deals;
    const index = dropIndex(column, id, order);
    const unchanged = to === deal.stage && column.findIndex((d) => d.id === id) === index;
    if (unchanged) {
      setItems(visibleItems(board, filters, today));
      return;
    }
    setItems((prev) => ({ ...prev, [to]: order }));
    move.mutate({ deal, stage: to, index });
  }

  const active = activeId !== null ? byId.get(activeId) : undefined;
  const activeStage = activeId !== null ? findStage(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setItems(visibleItems(board, filters, today));
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable: "To move a deal, press space. Use the arrow keys to move it, space or enter to drop it, or escape to cancel.",
        },
      }}
    >
      {/* Below about 1240px the board scrolls sideways rather than squeezing the open columns. */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="grid min-w-[1180px] items-start gap-3.5" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr)) 210px 210px" }}>
        {STAGES.map((s) => {
          const column = board.columns.find((c) => c.stage === s.key)!;
          const ids = items[s.key] ?? [];
          const closed = isClosed(s.key);
          return (
            <section key={s.key} className="flex min-w-0 flex-col gap-2.5" aria-label={s.label} data-testid={`column-${s.key}`}>
              <ColumnHeader column={column} onAdd={() => openAddDeal({ stage: s.key })} />
              <DropArea stage={s.key} ids={ids} closed={closed}>
                {ids.map((id) => {
                  const deal = byId.get(id);
                  if (!deal) return null;
                  return closed ? <SortableRow key={id} deal={deal} /> : <SortableCard key={id} deal={deal} />;
                })}
                {closed && ids.length === 0 && <p className="py-3 text-center text-[12px] text-muted">No deals</p>}
              </DropArea>
              {!closed && (
                <button
                  type="button"
                  onClick={() => openAddDeal({ stage: s.key })}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-ink/[0.04] p-2.5 text-[13px] font-semibold text-muted hover:bg-ink/[0.07] hover:text-ink"
                >
                  <Plus size={15} />
                  Add deal
                </button>
              )}
            </section>
          );
        })}
      </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? (
          <div className={`cursor-grabbing bg-panel shadow-lift ${activeStage && isClosed(activeStage) ? "rounded-lg px-3.5 py-2.5" : "rounded-xl p-3.5"}`}>
            {activeStage && isClosed(activeStage) ? <RowBody deal={active as Deal} /> : <CardBody deal={active as Deal} />}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
