The MVP is built, following `docs/plan.md`. `npm test` passes: 213 pytest, 87 Vitest and 44 Playwright tests. A person still needs to try it end to end (see "Not yet proven" below).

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

## Review findings (2026-12-01)

Review of `mvp` against `main` with `docs/REVIEW.md`. No Important findings; no style nits were reported.

1. **Bug (minor), pipeline moves queued behind a failed move.** Moves go to the server one at a time. If one fails while another waits, the rollback also takes the waiting move off the screen, but that move is still sent, with an index worked out as if the failed move had succeeded, so it can land one place off. Status: fixed. Moves queued behind a failed one are now cancelled without being sent (`frontend/src/features/pipeline/moveQueue.ts`, with unit tests).
2. **Spec, colors.** `--muted` and the link color differ from the spec's token table, to meet the 4.5:1 contrast rule (BRD-2). Status: fixed in the spec. The token table now lists `#52737E` for `--muted` and `--cerulean-text` for links, since the spec's own BRD-2 rules out the original values.
3. **Spec, extra filters.** The Deals table has a stage filter and a "Late only" filter the spec doesn't list. Status: fixed in the spec. UI-TBL-3 now lists both filters; they were already tested and the API had them (API-4).
4. **Spec, pipeline full reload.** With 500 deals a full reload of the pipeline takes 220 to 245ms, over the 200ms page-load target. Status: fixed, no code change needed. That figure was from the dev server. On a production build with 500 deals, a full reload until all 500 cards are on screen takes 66 to 100ms (median about 83ms over 16 reloads in Chrome at 1440px).

## Review findings (2026-12-07)

Review of `mvp` against `main` with `docs/REVIEW.md`, including the move queue fix above. One Important finding; style was not reviewed. All three are fixed, and `npm test` passes.

1. **Bug (Important), timelines stop at 100 entries.** Each "Show more" asked for one bigger page (`page_size` of 20 times the pages shown), but the timeline endpoints allow at most 100, so the sixth "Show more" got a 422 and later entries could not be reached (UI-REC-4). Status: fixed. The three record pages share one timeline hook that fetches page 2, 3 and so on, 20 at a time (`frontend/src/features/activities/api.ts`). A unit test reads a 130-entry timeline to the end.
2. **Bug (minor), the deal form can change the close date by itself.** Picking Won or Lost fills in today's date, but picking an open stage afterwards left it at today, so a deal could be saved with a new close date and no stage change. Status: fixed. Picking an open stage puts back the close date from before Won or Lost filled it in, unless a date was typed since, and going back to the deal's saved stage also puts back its saved probability (BR2). Unit tests cover both.
3. **Plan, end-to-end setup.** `docs/plan.md` says the end-to-end tests use one worker with a reset before each spec file; they now run in parallel, each worker with its own servers and database (as `AGENTS.md` says). Status: fixed in the plan.

## Review findings (2026-12-07, second pass)

Second review of `mvp` against `main` with `docs/REVIEW.md`, after the fixes above. One Important finding, now fixed; style was not reviewed.

1. **Bug (Important), the fix for finding 2 above missed closed stages.** On a Won deal, picking Lost filled in today, and picking Won again (the saved stage) left today in place, because the saved close date was put back only for open stages. The same happened from Lost to Won and back to Lost. Status: fixed. Going back to the deal's saved stage now puts back its saved close date as well as its probability, whether that stage is open or closed (`frontend/src/features/deals/DealForm.tsx`). A unit test covers Won to Lost to Won and Lost to Won to Lost, and fails without the fix.

## Changes from the spec

- `--muted` is #52737E, not #5B7C87, which is 4.49:1 on white and fails the 4.5:1 rule (BRD-2). Links use a darker Cerulean (#0E7194), since Cerulean itself is 3.96:1. White on Cerulean and Raspberry is below 4.5:1 (it meets the 3:1 large-text level), so it's used only on bold or large text. Now written into the spec's token table.
- The Deals table also has a stage filter and a "Late only" filter. Now written into the spec (UI-TBL-3).
- Compared with the Horizon mockups: tab and secondary text are darker (the contrast fix above), every pipeline column header has the "+" the spec asks for (UI-PIP-5), and card dates in another year show the year.

## Checked by measurement

With 5,000 organizations, contacts and activities and 500 deals, on the dev server:

- API responses: 2 to 13ms. The pytest performance test's limit is 500ms.
- Tables, record pages and the dashboard: about 50ms moving between sections and about 100 to 150ms on a full reload, under the 200ms target.
- The pipeline with 500 cards: about 140ms moving to it from another section, and 220 to 245ms on a full reload on the dev server. On a production build the full reload takes 66 to 100ms. A drop updates the totals within about 100ms, and dragging is about 7ms slower per pointer step than with 40 deals.

## Not yet proven

- Criterion 8: a person using every section by hand. The walkthrough so far was scripted in Chrome (`docs/screenshots/`), with no console errors.
- Following this file from a fresh clone, ideally by someone non-technical.
- Running with the network switched off. `uv sync` works offline, fonts are bundled, and every end-to-end test fails on any request to an outside host, but the app hasn't been started with no network at all.
- Windows and Linux. Everything was run on a Mac only.
- Production build timings, apart from the pipeline reload: the other figures above are from the dev server.
