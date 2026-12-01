import * as Popover from "@radix-ui/react-popover";
import { useQuery } from "@tanstack/react-query";
import { Building2, Handshake, Search, User } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { api, qs } from "../../api/client";
import type { Contact, Deal, Organization, Page } from "../../api/types";
import { SEARCH_DELAY_MS } from "../table/SearchBox";

type Result = { key: string; to: string; label: string; hint: string | null; group: string };

const LIMIT = 5;

function useResults(q: string) {
  const query = qs({ q, page_size: LIMIT });
  const enabled = q.trim().length > 0;
  const orgs = useQuery({
    queryKey: ["organizations", "list", query],
    queryFn: () => api.get<Page<Organization>>(`/organizations${query}`),
    enabled,
  });
  const contacts = useQuery({
    queryKey: ["contacts", "list", query],
    queryFn: () => api.get<Page<Contact>>(`/contacts${query}`),
    enabled,
  });
  const deals = useQuery({
    queryKey: ["deals", "list", query],
    queryFn: () => api.get<Page<Deal>>(`/deals${query}`),
    enabled,
  });
  const results: Result[] = [
    ...(orgs.data?.items ?? []).map((o) => ({
      key: `o${o.id}`,
      to: `/organizations/${o.id}`,
      label: o.name,
      hint: o.industry,
      group: "Organizations",
    })),
    ...(contacts.data?.items ?? []).map((c) => ({
      key: `c${c.id}`,
      to: `/contacts/${c.id}`,
      label: c.name,
      hint: c.organization_name,
      group: "Contacts",
    })),
    ...(deals.data?.items ?? []).map((d) => ({
      key: `d${d.id}`,
      to: `/deals/${d.id}`,
      label: d.name,
      hint: d.organization_name ?? d.former_organization_name,
      group: "Deals",
    })),
  ];
  return { results, loading: orgs.isFetching || contacts.isFetching || deals.isFetching };
}

const GROUP_ICONS = { Organizations: Building2, Contacts: User, Deals: Handshake } as const;

/** "Search everything": up to five organizations, contacts and deals each (UI-LAY-2). */
export function GlobalSearch() {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();
  const { results, loading } = useResults(q);

  useEffect(() => {
    const t = setTimeout(() => setQ(text), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => setActive(0), [q]);

  function go(index: number) {
    const r = results[index];
    if (!r) return;
    setOpen(false);
    setText("");
    setQ("");
    navigate(r.to);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(active);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  let lastGroup = "";
  const showList = open && q.trim().length > 0;
  return (
    <Popover.Root open={showList} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div className="flex w-[190px] items-center gap-2 xl:w-[260px] rounded-lg bg-tint px-3 py-2 text-muted focus-within:ring-1 focus-within:ring-cerulean">
          <Search size={16} />
          <input
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-label="Search everything"
            placeholder="Search everything"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if ((e.target as HTMLElement).closest?.("[aria-label='Search everything']")) e.preventDefault();
          }}
          className="panel z-50 w-[380px] p-1.5 shadow-lift"
        >
          <ul id={listId} role="listbox" aria-label="Search results" className="max-h-[420px] overflow-y-auto">
            {results.length === 0 && (
              <li className="px-3 py-3 text-[13px] text-muted">{loading ? "Searching" : `Nothing found for "${q}"`}</li>
            )}
            {results.map((r, i) => {
              const header = r.group !== lastGroup ? r.group : null;
              lastGroup = r.group;
              const Icon = GROUP_ICONS[r.group as keyof typeof GROUP_ICONS];
              return (
                <li key={r.key} role="presentation">
                  {header && <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold text-muted uppercase">{header}</div>}
                  <div
                    role="option"
                    aria-selected={active === i}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(i)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] ${active === i ? "bg-tint" : ""}`}
                  >
                    <Icon size={14} className="shrink-0 text-muted" />
                    <span className="font-medium">{r.label}</span>
                    {r.hint && <span className="truncate text-muted"> {r.hint}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
