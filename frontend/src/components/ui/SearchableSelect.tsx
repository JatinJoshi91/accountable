import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";

export type Option = { value: number; label: string; hint?: string; group?: string };

type Props = {
  id?: string;
  value: number | null;
  /** The label of the selected value, which may not be among the current options. */
  selectedLabel: string | null;
  options: Option[];
  loading?: boolean;
  onSearch: (q: string) => void;
  onChange: (value: number | null) => void;
  placeholder: string;
  emptyText?: string;
  addNewLabel?: string;
  onAddNew?: (typed: string) => void;
  clearable?: boolean;
  invalid?: boolean;
};

/** A select that searches as you type and can offer "Add new" inline. */
export function SearchableSelect({
  id,
  value,
  selectedLabel,
  options,
  loading,
  onSearch,
  onChange,
  placeholder,
  emptyText = "No matches",
  addNewLabel,
  onAddNew,
  clearable = true,
  invalid,
}: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const items = onAddNew ? [...options, null] : options; // null is "Add new"

  useEffect(() => {
    if (open) onSearch(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  useEffect(() => setActive(0), [q, options.length]);

  function choose(index: number) {
    const item = items[index];
    if (item === undefined) return;
    setOpen(false);
    setQ("");
    if (item === null) onAddNew?.(q);
    else onChange(item.value);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(active);
    }
  }

  let lastGroup: string | undefined;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={invalid || undefined}
          className={`flex w-full items-center justify-between gap-2 rounded-lg bg-tint px-3 py-2 text-left text-sm ring-1 outline-none focus:ring-cerulean ${invalid ? "ring-raspberry" : "ring-transparent"}`}
        >
          <span className={value === null ? "text-muted" : "text-ink"}>{value === null ? placeholder : selectedLabel}</span>
          <ChevronDown size={16} className="shrink-0 text-muted" />
        </Popover.Trigger>
        {clearable && value !== null && (
          <button
            type="button"
            aria-label="Clear"
            className="absolute top-1/2 right-8 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"
            onClick={() => onChange(null)}
          >
            <X size={14} />
          </button>
        )}
      </div>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="panel z-[60] w-[var(--radix-popover-trigger-width)] p-1.5 shadow-lift"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector("input")?.focus();
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search"
            aria-label="Search"
            aria-controls={listId}
            className="mb-1 w-full rounded-md bg-tint px-2.5 py-1.5 text-sm outline-none"
          />
          <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto">
            {loading && options.length === 0 && <li className="px-2.5 py-2 text-[13px] text-muted">Searching</li>}
            {!loading && options.length === 0 && <li className="px-2.5 py-2 text-[13px] text-muted">{emptyText}</li>}
            {options.map((o, i) => {
              const header = o.group && o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              return (
                <li key={o.value} role="presentation">
                  {header && <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold text-muted uppercase">{header}</div>}
                  <div
                    role="option"
                    aria-selected={o.value === value}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(i)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] ${active === i ? "bg-tint" : ""}`}
                  >
                    <span>
                      {o.label}
                      {o.hint && (
                        <>
                          {" "}
                          <span className="ml-1 text-muted">{o.hint}</span>
                        </>
                      )}
                    </span>
                    {o.value === value && <Check size={14} className="text-sea-green-text" />}
                  </div>
                </li>
              );
            })}
            {onAddNew && (
              <li role="presentation">
                <div
                  role="option"
                  aria-selected={false}
                  onMouseEnter={() => setActive(options.length)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(options.length)}
                  className={`mt-1 flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-cerulean-text ${active === options.length ? "bg-tint" : ""}`}
                >
                  <Plus size={14} />
                  {addNewLabel ?? "Add new"}
                  {q && <span className="font-normal text-muted">"{q}"</span>}
                </div>
              </li>
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
