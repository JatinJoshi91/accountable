import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";

export type MenuItem = { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean };

export function Menu({ items, label = "Actions" }: { items: MenuItem[]; label?: string }) {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger
        className="rounded-md p-1.5 text-muted hover:bg-tint hover:text-ink data-[state=open]:bg-tint"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <MoreHorizontal size={16} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="end"
          sideOffset={4}
          className="panel z-50 min-w-[150px] p-1 shadow-lift"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item) => (
            <Dropdown.Item
              key={item.label}
              onSelect={item.onSelect}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] outline-none data-[highlighted]:bg-tint ${item.danger ? "text-raspberry-text" : "text-ink"}`}
            >
              {item.icon}
              {item.label}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
