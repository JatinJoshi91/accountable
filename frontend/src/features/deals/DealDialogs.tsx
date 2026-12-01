import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Deal } from "../../api/types";
import { Dialog } from "../../components/ui/Dialog";
import { notify } from "../../components/ui/Toaster";
import { useSaveDeal } from "./api";
import { DealForm, type DealDefaults } from "./DealForm";

type DealDialogsValue = {
  openAddDeal: (defaults?: DealDefaults) => void;
  openEditDeal: (deal: Deal) => void;
};

const DealDialogsContext = createContext<DealDialogsValue>({ openAddDeal: () => {}, openEditDeal: () => {} });

type Open = { mode: "add"; defaults: DealDefaults } | { mode: "edit"; deal: Deal } | null;

/** Holds the add and edit deal dialogs, so the top bar, tables, record pages and board can open them. */
export function DealDialogsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const save = useSaveDeal();
  const openAddDeal = useCallback((defaults: DealDefaults = {}) => setOpen({ mode: "add", defaults }), []);
  const openEditDeal = useCallback((deal: Deal) => setOpen({ mode: "edit", deal }), []);
  const value = useMemo(() => ({ openAddDeal, openEditDeal }), [openAddDeal, openEditDeal]);

  return (
    <DealDialogsContext.Provider value={value}>
      {children}
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)} title={open?.mode === "edit" ? "Edit deal" : "Add deal"} width={600}>
        {open && (
          <DealForm
            key={open.mode === "edit" ? `edit-${open.deal.id}` : "add"}
            deal={open.mode === "edit" ? open.deal : undefined}
            defaults={open.mode === "add" ? open.defaults : undefined}
            onCancel={() => setOpen(null)}
            onSubmit={async (data) => {
              await save.mutateAsync({ id: open.mode === "edit" ? open.deal.id : undefined, data });
              notify.success("Deal saved");
              setOpen(null);
            }}
          />
        )}
      </Dialog>
    </DealDialogsContext.Provider>
  );
}

export function useDealDialogs() {
  return useContext(DealDialogsContext);
}
