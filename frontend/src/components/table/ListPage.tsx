import type { ReactNode } from "react";
import { Panel } from "../ui/Panel";

/** Search, filters and the add button above the table, in one white panel with the pagination. */
export function ListToolbar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {children}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function TablePanel({ children }: { children: ReactNode }) {
  return <Panel className="overflow-hidden">{children}</Panel>;
}
