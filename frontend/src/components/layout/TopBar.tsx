import { Plus } from "lucide-react";
import { NavLink } from "react-router";
import { Button } from "../ui/Button";
import { GlobalSearch } from "./GlobalSearch";

const TABS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

export function TopBar({ onAddDeal }: { onAddDeal: () => void }) {
  return (
    <header className="panel flex items-center gap-4 py-2.5 pr-3 pl-[18px] xl:gap-7">
      <NavLink to="/" className="flex items-center gap-2.5 text-[17px] font-bold text-ink hover:no-underline">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink text-sea-green" aria-hidden>
          A
        </span>
        Accountable
      </NavLink>
      <nav className="flex gap-1" aria-label="Sections">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `rounded-lg px-3 py-2 xl:px-3.5 hover:no-underline ${isActive ? "bg-ink font-semibold text-white" : "font-medium text-muted hover:text-ink"}`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2.5">
        <GlobalSearch />
        <Button icon={<Plus size={16} />} onClick={onAddDeal}>
          Add deal
        </Button>
      </div>
    </header>
  );
}
