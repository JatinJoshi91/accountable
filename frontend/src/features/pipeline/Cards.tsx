import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { memo, type CSSProperties, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import type { Deal } from "../../api/types";
import { LateTag } from "../../components/ui/Tag";
import { formatDateShort } from "../../lib/dates";
import { usd, usdShort } from "../../lib/money";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** An open deal's card. Also used, without dragging, in the drag overlay. */
export const CardBody = memo(function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="leading-snug font-semibold">{deal.name}</div>
          <div className="mt-0.5 truncate text-[12px] text-muted">
            {deal.organization_name ?? (deal.former_organization_name ? `No organization (was ${deal.former_organization_name})` : "No organization")}
          </div>
        </div>
        {deal.late && <LateTag />}
      </div>
      <div className="num mt-3 text-base font-semibold tracking-tight">{usd(deal.value_cents)}</div>
      <div className="num text-[11px] text-muted">
        {deal.probability}% · expected {usd(deal.expected_cents)}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 text-[12px] text-muted shadow-[0_-1px_0_var(--hairline)]">
        <span className="flex min-w-0 items-center truncate">
          {deal.contact_name ? (
            <>
              <span className="mr-1.5 inline-grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-tint text-[9px] font-semibold text-ink">
                {initials(deal.contact_name)}
              </span>
              <span className="truncate">{deal.contact_name}</span>
            </>
          ) : (
            "No main contact"
          )}
        </span>
        <span className={`num shrink-0 ${deal.late ? "font-semibold text-raspberry-text" : ""}`}>{formatDateShort(deal.close_date)}</span>
      </div>
    </>
  );
});

/** A closed deal's compact row in Won or Lost. */
export const RowBody = memo(function RowBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="text-[13px] leading-snug font-semibold">{deal.name}</div>
      <div className="num mt-0.5 flex justify-between text-[12px] text-muted">
        <b className="font-semibold text-ink">{usdShort(deal.value_cents)}</b>
        <span>{formatDateShort(deal.close_date)}</span>
      </div>
    </>
  );
});

function useDraggableDeal(deal: Deal) {
  const navigate = useNavigate();
  const sortable = useSortable({ id: deal.id, data: { stage: deal.stage } });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
  };
  const open = () => navigate(`/deals/${deal.id}`);
  const onKeyDown = (e: KeyboardEvent) => {
    sortable.listeners?.onKeyDown?.(e);
    if (e.key === "Enter" && !sortable.isDragging && !e.defaultPrevented) open();
  };
  return { ...sortable, style, open, onKeyDown };
}

export const SortableCard = memo(function SortableCard({ deal }: { deal: Deal }) {
  const s = useDraggableDeal(deal);
  return (
    <div
      ref={s.setNodeRef}
      style={s.style}
      {...s.attributes}
      {...s.listeners}
      onKeyDown={s.onKeyDown}
      onClick={s.open}
      aria-roledescription="Deal card"
      aria-label={`${deal.name}, ${usd(deal.value_cents)}${deal.late ? ", late" : ""}`}
      data-testid="deal-card"
      data-deal-id={deal.id}
      className={`cursor-grab rounded-xl bg-panel p-3.5 shadow-panel outline-none select-none focus-visible:ring-2 focus-visible:ring-cerulean ${s.isDragging ? "opacity-40 ring-2 ring-sea-mist ring-dashed" : ""}`}
    >
      <CardBody deal={deal} />
    </div>
  );
});

export const SortableRow = memo(function SortableRow({ deal }: { deal: Deal }) {
  const s = useDraggableDeal(deal);
  return (
    <div
      ref={s.setNodeRef}
      style={s.style}
      {...s.attributes}
      {...s.listeners}
      onKeyDown={s.onKeyDown}
      onClick={s.open}
      aria-roledescription="Deal card"
      aria-label={`${deal.name}, ${usd(deal.value_cents)}`}
      data-testid="deal-card"
      data-deal-id={deal.id}
      className={`cursor-grab bg-panel py-2.5 outline-none select-none shadow-[0_-1px_0_var(--hairline)] first:shadow-none focus-visible:ring-2 focus-visible:ring-cerulean ${s.isDragging ? "opacity-40" : ""}`}
    >
      <RowBody deal={deal} />
    </div>
  );
});
