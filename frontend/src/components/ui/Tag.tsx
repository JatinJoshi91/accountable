import type { ReactNode } from "react";
import type { ContactStatus } from "../../api/types";
import { stageInfo, type Stage } from "../../lib/stages";

const base = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap";

export function Tag({ children, tone = "plain", title }: { children: ReactNode; tone?: "plain" | "alert"; title?: string }) {
  const color = tone === "alert" ? "bg-raspberry text-white" : "bg-tint text-ink";
  return (
    <span className={`${base} ${color}`} title={title}>
      {children}
    </span>
  );
}

export function LateTag() {
  return <Tag tone="alert">Late</Tag>;
}

export function StageTag({ stage }: { stage: Stage }) {
  const s = stageInfo(stage);
  return (
    <span className={base} style={{ background: s.color, color: s.onColor }} data-stage={stage}>
      {s.label}
    </span>
  );
}

const statusStyle: Record<ContactStatus, { label: string; className: string }> = {
  lead: { label: "Lead", className: "bg-tint text-ink" },
  qualified: { label: "Qualified", className: "bg-marigold/30 text-marigold-text" },
  customer: { label: "Customer", className: "bg-sea-green/20 text-sea-green-text" },
};

export function StatusTag({ status }: { status: ContactStatus }) {
  const s = statusStyle[status];
  return <span className={`${base} ${s.className}`}>{s.label}</span>;
}

export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};
