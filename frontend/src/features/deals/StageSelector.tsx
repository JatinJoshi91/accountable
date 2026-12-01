import type { Deal } from "../../api/types";
import { notify } from "../../components/ui/Toaster";
import { STAGES } from "../../lib/stages";
import { useSetStage } from "./api";
import { stageToast } from "./stageChange";

/** Six stage buttons; picking one sends only the stage, and the server applies the rules. */
export function StageSelector({ deal }: { deal: Deal }) {
  const setStage = useSetStage();
  return (
    <div role="radiogroup" aria-label="Stage" className="grid grid-cols-6 gap-1 rounded-lg bg-tint p-1">
      {STAGES.map((s) => {
        const current = s.key === deal.stage;
        return (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={current}
            disabled={setStage.isPending}
            onClick={async () => {
              if (current) return;
              try {
                const saved = await setStage.mutateAsync({ id: deal.id, stage: s.key });
                notify.success(stageToast(saved.name, saved.stage, saved.probability));
              } catch (err) {
                notify.error(err instanceof Error ? err.message : "Couldn't change the stage");
              }
            }}
            className={`rounded-md px-1 py-1.5 text-[12px] font-semibold transition ${current ? "" : "text-muted hover:bg-white hover:text-ink"}`}
            style={current ? { background: s.color, color: s.onColor } : undefined}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
