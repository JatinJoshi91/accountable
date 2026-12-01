import { Outlet, useLocation } from "react-router";
import { useDealDialogs } from "../../features/deals/DealDialogs";
import { TopBar } from "./TopBar";

/** Page widths: 1360px, or 1440px on the pipeline so all six columns fit. */
export function AppLayout() {
  const { pathname } = useLocation();
  const { openAddDeal } = useDealDialogs();
  const wide = pathname.startsWith("/pipeline");
  return (
    <div
      className="mx-auto flex flex-col gap-5 px-8 pt-5 pb-10"
      style={{ maxWidth: wide ? 1440 : 1360, paddingLeft: wide ? 28 : 32, paddingRight: wide ? 28 : 32 }}
    >
      <TopBar onAddDeal={() => openAddDeal()} />
      <main className="flex flex-col gap-5">
        <Outlet />
      </main>
    </div>
  );
}
