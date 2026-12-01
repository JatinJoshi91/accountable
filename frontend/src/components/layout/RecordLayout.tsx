import type { ReactNode } from "react";
import { Link } from "react-router";
import { EmptyState } from "../ui/EmptyState";
import { Panel } from "../ui/Panel";

/** Record pages: details on the left, timeline on the right. */
export function RecordLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid items-start gap-5" style={{ gridTemplateColumns: "minmax(0, 5fr) minmax(0, 7fr)" }}>
      <div className="flex min-w-0 flex-col gap-5">{left}</div>
      <div className="min-w-0">{right}</div>
    </div>
  );
}

export function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-2.5 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="m-0 min-w-0 break-words">{value ?? <span className="text-muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function NotFound({ what, back, backLabel }: { what: string; back: string; backLabel: string }) {
  return (
    <Panel>
      <EmptyState
        title={`${what} not found`}
        detail="It may have been deleted."
        action={
          <Link to={back} className="font-semibold">
            {backLabel}
          </Link>
        }
      />
    </Panel>
  );
}

/** A compact list of linked records with an add button, such as an organization's contacts. */
export function LinkedList({
  title,
  count,
  action,
  children,
  empty,
}: {
  title: string;
  count: number | undefined;
  action: ReactNode;
  children: ReactNode;
  empty: string;
}) {
  return (
    <Panel className="px-6 py-5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[15px]">
          {title} {count !== undefined && <span className="num ml-1 text-[13px] font-normal text-muted">{count}</span>}
        </h2>
        {action}
      </div>
      {count === 0 ? <p className="py-2 text-[13px] text-muted">{empty}</p> : <ul className="divide-y divide-hairline">{children}</ul>}
    </Panel>
  );
}
