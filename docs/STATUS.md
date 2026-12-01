The project has not yet started.

## Done

- `docs/intent.md` clarified after a scoping interview: delete behavior, required links, Won/Lost columns, stage probabilities, close behavior, activity linking, dashboard ranges, scale and sample data size.
- `docs/spec.md` written: requirements and design for the MVP, with open concerns listed at the top.
- `docs/mockups/`: three design directions for the dashboard and pipeline (Ledger, Horizon, Cockpit), each as HTML with a 1440px-wide screenshot beside it. Shared sample figures and chart helpers are in `docs/mockups/shared/`. Horizon chosen for the dashboard and pipeline, with the dashboard changed: no greeting, the monthly chart with follow-ups beside it, then four figures across the page in the funnel's stage colors, then Ledger's sales funnel, won and lost, and recent activity. `docs/spec.md` updated to match.
- `docs/plan.md` written: files that change, order of work in phases, risks and proof. Decisions D1 to D6 from planning agreed and written into `docs/spec.md`. Requirement IDs added to `docs/spec.md`, with a traceability table in `docs/plan.md` mapping each to its phase. Code structure in the plan changed to feature folders (backend `crm/<feature>/` with tables, models, service and routes; frontend `features/<feature>/` owning its forms and hooks). No app code yet.
