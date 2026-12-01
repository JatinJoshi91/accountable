import type { ReactNode } from "react";

export function EmptyState({ title, detail, action }: { title: string; detail?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="font-serif text-[22px] leading-tight text-ink">{title}</p>
      {detail && <p className="max-w-md text-[13px] text-muted">{detail}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
