export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";

export type StageInfo = {
  key: Stage;
  label: string;
  probability: number;
  /** The stage color, for fills. */
  color: string;
  /** Text on a fill of the stage color. */
  onColor: string;
  open: boolean;
};

export const STAGES: StageInfo[] = [
  { key: "new", label: "New", probability: 10, color: "var(--stage-new)", onColor: "var(--ink)", open: true },
  { key: "qualified", label: "Qualified", probability: 25, color: "var(--stage-qualified)", onColor: "var(--ink)", open: true },
  { key: "proposal", label: "Proposal", probability: 50, color: "var(--stage-proposal)", onColor: "var(--ink)", open: true },
  { key: "negotiation", label: "Negotiation", probability: 75, color: "var(--stage-negotiation)", onColor: "#fff", open: true },
  { key: "won", label: "Won", probability: 100, color: "var(--stage-won)", onColor: "#fff", open: false },
  { key: "lost", label: "Lost", probability: 0, color: "var(--stage-lost)", onColor: "var(--ink)", open: false },
];

export const STAGE_KEYS = STAGES.map((s) => s.key);
export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key);

export function stageInfo(stage: Stage): StageInfo {
  return STAGES.find((s) => s.key === stage)!;
}

export function isClosed(stage: Stage): boolean {
  return stage === "won" || stage === "lost";
}
