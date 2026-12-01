The MVP is built, following `docs/plan.md`. `npm test` passes: 213 pytest, 80 Vitest and 44 Playwright tests. A person still needs to try it end to end (see "Not yet proven" below).

## How to run it

One-time setup:

1. Install Node.js 24 or later from nodejs.org, and uv from docs.astral.sh/uv.
2. In this folder, run `npm install`.

Then:

- `npm run dev` starts Accountable. Open http://localhost:5173 and you land on the dashboard. The first start creates `data/accountable.db` and fills it with sample data. Stop it with Ctrl+C.
- `npm run seed` resets the data to the sample data. It works with the app running or stopped.
- `npm test` runs every test. The end-to-end tests also need Google Chrome installed. They run in parallel, and each Playwright worker starts its own copy of the app (a production build of the frontend, on ports from 5200 and 8200) with its own database in `data/e2e/`, so they never change your data, and they can run while `npm run dev` is running. The whole run takes about 25 seconds.

Your data is in `data/accountable.db`. There are no migrations yet: after a change to the tables, run `npm run seed` (which deletes your changes).

## Done

- `docs/intent.md` clarified after a scoping interview: delete behavior, required links, Won/Lost columns, stage probabilities, close behavior, activity linking, dashboard ranges, scale and sample data size.
- `docs/spec.md` written: requirements and design for the MVP, with open concerns listed at the top.
- `docs/mockups/`: three design directions for the dashboard and pipeline (Ledger, Horizon, Cockpit), each as HTML with a 1440px-wide screenshot beside it. Horizon chosen, with the dashboard changed as described in `docs/spec.md`.
- `docs/plan.md` written: files that change, order of work in phases, risks, proof and traceability. Decisions D1 to D6 agreed and written into `docs/spec.md`.
- Phase 1, scaffolding: npm workspace with `frontend/`, Python project building the `accountable` package from `backend/`, `npm run dev`, `npm test` (pytest, then typecheck and Vitest, then Playwright; it stops at the first suite that fails) and `npm run seed`. Playwright fails if `data/accountable.db` changes during the tests.
- Phase 2, backend: schema, the four record types with validation, stage rules, positions and moves, activities and follow-ups, delete behavior and impact counts, search, sort and paging, timelines, pipeline and dashboard figures, sample data, first-start loading and reset. Includes the performance test.
- Phase 3, layout and brand: tokens, bundled fonts, top bar, page widths, panels, shared UI parts, API client, TanStack Query, money and date formatting, contrast tests.
- Phase 4, tables and forms: Organizations, Contacts and Deals tables with search, sort, paging and filters kept in the URL, add and edit dialogs with inline "Add new" pickers, delete confirmation with impact counts, toasts, stage change from the Deals table's edit dialog.
- Phase 5, record pages and activities: organization, contact and deal pages with linked records, timelines (newest first, 20 at a time), log, edit and delete activities, "Mark done", the deal stage selector, the full activity list at `/activities`, and the top bar search dropdown.
- Phase 6, pipeline: every deal in six columns (Won and Lost as compact lists), column and board figures, dragging within and between columns with a placeholder, optimistic moves with rollback and toasts, add in a column, "Late only" and close date filters (filtered drops follow D3), keyboard dragging, cards open the deal. Board logic is tested against the same examples as the backend (`frontend/src/features/pipeline/board-examples.json`).
- Phase 7, dashboard: revenue line chart with the current month labelled and values on hover, follow-ups with "Done", the four figure tiles, the sales funnel, the won and lost bar chart, recent activity with "View all". Every change refreshes it.
- Phase 8, proof: persistence across a backend restart and reset with the app running, checks at 1024px and 1280px (the top bar was narrowed and the board scrolls sideways below about 1240px), a scripted walkthrough in Chrome with no console errors, screenshots of each screen in `docs/screenshots/`.
- `npm test` checked to exit non-zero when any backend, unit or end-to-end test fails, and a test left with `.only` now fails the run. Added a Testing section to `AGENTS.md`.
- Compared the dashboard and pipeline with the Horizon mockups at 1440px using Playwright (`docs/screenshots/mockup-comparison/`: mockup, before and after). Fixed: the top row of the dashboard is the mockup's height, follow-ups show a plain checkbox and grey links, the won and lost bars and month boxes match, recent activity shows one link per entry (the deal for a stage change, otherwise the contact); pipeline columns run full length with the page scrolling, Won and Lost end on a whole row with "N more, scroll to see", and the close date filter is a compact chip.
- `npm test` sped up from about 2 minutes to about 25 seconds, with the same tests: the end-to-end tests run in parallel, each worker with its own backend, database and frontend, against a production build. Two tests were fixed that were sensitive to timing: keyboard dragging (a key pressed the instant a drag starts can be missed) and dragging within a column (the drop is now aimed at the slot the card should end in).

## Changes from the spec

- `--muted` is #52737E, not #5B7C87, which is 4.49:1 on white and fails the 4.5:1 rule (BRD-2). Links use a darker Cerulean (#0E7194), since Cerulean itself is 3.96:1. White on Cerulean and Raspberry is below 4.5:1 (it meets the 3:1 large-text level), so it's used only on bold or large text.
- The Deals table also has a stage filter and a "Late only" filter.
- Compared with the Horizon mockups: tab and secondary text are darker (the contrast fix above), every pipeline column header has the "+" the spec asks for (UI-PIP-5), and card dates in another year show the year.

## Checked by measurement

With 5,000 organizations, contacts and activities and 500 deals, on the dev server:

- API responses: 2 to 13ms. The pytest performance test's limit is 500ms.
- Tables, record pages and the dashboard: about 50ms moving between sections and about 100 to 150ms on a full reload, under the 200ms target.
- The pipeline with 500 cards: about 140ms moving to it from another section, but 220 to 245ms on a full reload, over the 200ms target. A drop updates the totals within about 100ms, and dragging is about 7ms slower per pointer step than with 40 deals.

## Not yet proven

- Criterion 8: a person using every section by hand. The walkthrough so far was scripted in Chrome (`docs/screenshots/`), with no console errors.
- Following this file from a fresh clone, ideally by someone non-technical.
- Running with the network switched off. `uv sync` works offline, fonts are bundled, and every end-to-end test fails on any request to an outside host, but the app hasn't been started with no network at all.
- Windows and Linux. Everything was run on a Mac only.
- Production build timings: the figures above are from the dev server.
