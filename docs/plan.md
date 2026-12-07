# Plan: the Accountable MVP

How we build what `docs/intent.md` and `docs/spec.md` describe. The spec holds the rules; this plan says which files change, in what order, what could go wrong, how we prove it works, and which phase delivers each requirement.

## Files that change

No app code exists yet, so everything is new unless marked **(edit)**. Names inside a folder may shift during the build.

### Root

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json` | npm workspace; `dev`, `predev`, `seed`, `test` scripts |
| `pyproject.toml`, `uv.lock` | Python 3.12 project; builds the `accountable` package from `backend/accountable` so it imports the same way in the app, the seed and tests; pytest settings, using `importlib` import mode so test files in different folders can share a name; dependencies added with `uv add` |
| `playwright.config.ts` | installed Chrome, own ports and database, starts both servers |
| `.gitignore` **(edit)** | add `data/` |
| `docs/STATUS.md` **(edit)** | updated after each phase; ends with setup and run instructions |

`README.md` stays as it is.

### How the code is organized

Both apps are organized by feature, so each feature keeps its own code together and a later feature, such as products or invoices, is a new folder that leaves existing ones alone.

- A feature may import another feature's code directly, for example deals logging a stage change through activities.
- Code moves to a shared place only when two or more features use it.
- No repository layer, base classes, interfaces or dependency injection beyond FastAPI's own.

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `accountable/main.py` | FastAPI app; includes each feature's router; creates and seeds a new database on startup |
| `accountable/db.py` | engine, `ACCOUNTABLE_DB`, the shared table metadata, connections, transactions, SQLite settings |
| `accountable/clock.py` | the one source of today and now, which tests can replace |
| `accountable/listing.py` | the shared list contract: search, sort and paging parameters, query building and the `{ items, total, page, page_size }` response |
| `accountable/seed.py` | sample data and the `npm run seed` entry point |
| `accountable/crm/` | the CRM features below; later areas get folders beside it, such as `sales/` and `accounting/` |

Each feature folder under `crm/` has the same files, and only the ones it needs:

| File | Purpose |
|---|---|
| `tables.py` | its SQLAlchemy Core tables, constraints and indexes, on the shared metadata |
| `models.py` | its Pydantic requests and responses |
| `service.py` | its business rules and queries, in transactions |
| `routes.py` | its API router, thin: reads the request, calls the service, returns the response |

| Feature | Files | Holds |
|---|---|---|
| `crm/organizations/` | all four | records, counts and open value, timeline, delete (copies the name to its deals) |
| `crm/contacts/` | all four | records, status filter, timeline, delete |
| `crm/deals/` | all four, plus `stages.py` | records, stage rules, probability, positions and move, late, delete; `stages.py` has stage order, labels and default probabilities |
| `crm/activities/` | all four | records, contact linking, follow-ups, `stage_change` entries, the timeline query the three record types share, delete impact counts |
| `crm/pipeline/` | no `tables.py` | board cards and totals |
| `crm/dashboard/` | no `tables.py` | every dashboard figure, from aggregate queries |

`backend/tests/` has the same layout as the package, with the files listed under Proof.

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html` | build, `/api` proxy, Vitest |
| `src/main.tsx`, `src/App.tsx` | providers and routes |
| `src/styles/tokens.css`, `src/styles/index.css` | brand tokens, fonts, Tailwind |
| `src/api/` | shared only: the typed fetch client, shared response types such as the list page, and cache refresh after changes |
| `src/lib/` | money and date formatting, stages, late and overdue, URL table state |
| `src/components/layout/` | top bar, tabs, search, page header |
| `src/components/ui/` | button, panel, tag, dialog, menu, searchable select, toast, empty state |
| `src/components/table/` | data table, search box, pagination, row menu |
| `src/components/DeleteDialog.tsx` | confirmation with delete-impact counts |

Each feature folder holds its own pages, components, form and form schema, and query and mutation hooks (`api.ts`):

| Feature | Holds |
|---|---|
| `src/features/organizations/`, `contacts/`, `deals/` | list page, record page, form, hooks |
| `src/features/activities/` | timeline and its entries, log activity form, full activity list reached from "View all", hooks; used by the three record pages and the dashboard |
| `src/features/pipeline/` | page, board, columns, cards, filters, hooks, `boardState.ts` (pure move and totals logic) |
| `src/features/dashboard/` | page, revenue line chart, follow-ups, figure tiles, funnel, won and lost bar chart, recent activity, hooks |

Vitest files sit beside the code they test.

### End to end (`e2e/`)

`fixtures.ts` (console error check, database reset, API helpers) and the spec files listed under Proof.

## Order of work

This follows the spec's build order. Each phase writes its own tests, including its Playwright tests from phase 4, so the last phase isn't where problems first show up. A phase is done when `npm test` passes, `docs/STATUS.md` is updated and, for screen work, the screens have been checked by eye in Chrome.

### Phase 1: Scaffolding

- Workspace, Python project, both apps, the `/api` proxy and a health endpoint.
- The package layout from "How the code is organized": `db.py`, `clock.py`, an empty `crm/` and the frontend folders, with the `accountable` package importable through `uv sync`.
- `npm run dev`, `npm test` and a placeholder `npm run seed`; routes with empty pages.
- One smoke test each in pytest, Vitest and Playwright. Playwright gets its own ports and database from the start.

**Exit:** `npm run dev` shows the empty dashboard; `npm test` runs all three and fails when any one fails; `uv run python -c "import accountable"` works from the repo root.

### Phase 2: Backend

1. Schema, database settings and clock.
2. Create, read, update and delete for the four record types, with validation.
3. Deal rules: stage changes, probability, close date, Won side effects, positions, move.
4. Activity linking and delete behavior.
5. Search, sort, pagination, filters and timelines.
6. Pipeline and dashboard figures.
7. Seed, first-start loading and `npm run seed`.

**Exit:** every business rule and endpoint in the spec has a passing pytest; the seed works with the app stopped and running; the performance test passes, so slow queries are found now.

### Phase 3: Layout and brand

- Tokens, offline fonts, top bar, page widths, panels and the shared UI parts.
- API client, TanStack Query setup, money and date formatting.
- Contrast check on the text colors.

**Exit:** the shell matches the Horizon mockups, with no requests to outside hosts.

### Phase 4: Tables and forms

- Build the shared table with Organizations first, then reuse it for Contacts and Deals.
- URL state, status filter, empty states, add and edit dialogs, inline "Add new" in pickers.
- Delete confirmation and toasts.
- Changing a deal's stage from the Deals table, through the edit dialog in its row menu (BR1).

**Exit:** success criteria 2 and 3 work from the tables, with e2e tests.

### Phase 5: Record pages and activities

- Three record pages, timelines, log activity, edit and delete, "Mark done", the deal stage selector, the full activity list.
- The top bar search dropdown (UI-LAY-2), now that the record pages it opens exist.

**Exit:** the timeline part of criterion 5 passes.

### Phase 6: Pipeline

1. A static board matching the mockup.
2. `boardState.ts` with its unit tests.
3. Drag within and between columns, including empty columns, Won and Lost.
4. Optimistic update and rollback, toasts.
5. Add in a column, filters, keyboard dragging.
6. Check with 500 deals in the browser.

**Exit:** criterion 4 passes.

### Phase 7: Dashboard

- Follow-ups and figure tiles, then the line chart, funnel, bar chart and recent activity.
- Every change anywhere refreshes the dashboard's data.

**Exit:** criterion 6 passes, and a 1440px screenshot matches `docs/mockups/horizon-dashboard.png`.

### Phase 8: Proof and finish

- Fill gaps in the e2e suite, run the performance check and the hand walkthrough.
- Check 1024px and 1280px, run offline, and finish `docs/STATUS.md`.

**Exit:** every success criterion is proven as set out below.

## Risks

### Decisions made

The gaps and conflicts found while planning are settled and written into `docs/spec.md`. The labels are used below.

| # | Subject | Spec section |
|---|---|---|
| D1 | Which seeded customers have Won deals | Sample data |
| D2 | What the top bar search does | Screens, Layout |
| D3 | Pipeline filters, and where a card lands when filtered | Screens, Pipeline |
| D4 | Adding a deal straight into Won or Lost | Business rules, 4 |
| D5 | Changing stage, probability and close date in one save | Business rules, 1 |
| D6 | Which deals the figures under the funnel cover | Screens, Dashboard |

Also settled there: when a follow-up is overdue or upcoming, editing activities that have lost both links, and the "View all" page.

### Technical risks

| Risk | How we handle it |
|---|---|
| Tests touch real data, for example when Playwright connects to a running dev server. | Separate ports and database, strict ports, never reuse a running server. A test checks that `data/accountable.db` is unchanged. |
| `npm run seed` while the app runs hits locks or leaves half the data, especially on Windows. | Don't delete the file. Drop, create and load in one transaction, with WAL and a busy timeout. Python's SQLite driver needs setup for schema changes to be transactional. A failed first start must not leave an empty database. |
| "No raw SQL" and SQLite settings. | `PRAGMA` and transaction setup in `db.py` are the only exception. |
| Positions get gaps or duplicates after moves, deletes, form changes or quick drags. | One function owns positions, inside a write transaction; the client sends moves one at a time. Tests check each column is numbered 0 to n-1. |
| The optimistic board disagrees with the server, or a late refetch makes cards jump. | Pure client logic, tested against the same stage and totals examples as the backend (a shared JSON file). Cancel pending refetches during a move, then replace with server data. |
| Drag and drop fails with empty columns, scrolling columns or the narrow Won and Lost lists, and is flaky in tests. | Prove it early in phase 6. Make whole columns drop targets. Tests use real mouse steps and wait for the move response before reloading. |
| 500 cards make dragging slow; backend timing doesn't show this. | Memoize cards and check in the browser in phase 6. The spec rules out paging. |
| Dates shift by a day, or tests fail at a month end or on a particular day. | Dates travel as `YYYY-MM-DD` and are never parsed as UTC. Backend tests fix the clock, including the 1st of a month and a leap day. E2e dates are relative to today. |
| The seed looks wrong early in a month, with little "this month" data. | Place current-month deals between the 1st and today, and test the seed on several fixed dates. |
| The seed's 150 activities fill up with stage changes. | About 90 may be stage changes, leaving about 60 others. The test checks the mix. |
| Search treats `%` or `_` as wildcards, or ignores case only for English letters. | Escape wildcards. Test accented names and fix the comparison if they fail. |
| Performance targets differ: 200ms for page loads, 500ms in the pytest. | pytest fails above 500ms. Phase 8 measures against 200ms in the browser. |
| Cross-platform commands fail on Windows. | No shell-specific syntax in npm scripts; set environment variables in config files. We can only test on Mac here, so Windows and Linux remain unproven until someone runs them. |
| White text on Cerulean and Raspberry may be hard to read at small sizes. | Keep the brand colors, use bold or larger text, and report anything below 4.5:1. |

## Proof

`npm test` runs pytest, Vitest and Playwright, and fails if any fails.

### Backend unit and API tests (pytest, `backend/tests/`)

Each test has its own temporary database and a fixed clock. Paths are under `backend/tests/`, matching the package. The shared list contract is tested once in `test_listing.py`; each feature's `test_list.py` covers only its own search fields, sorts and filters.

| File | Proves |
|---|---|
| `crm/*/test_validation.py`, one per feature | required fields, lengths, email and URL, value and probability ranges; organization required on create and on edit only while the deal has one; former name is read-only; `stage_change` can't be created or edited by hand and has no follow-up; a new activity needs a contact or deal |
| `crm/deals/test_stage_rules.py` | default probabilities; a hand-set probability survives saves until the stage changes; one correctly worded entry linked to deal and contact; close date today for Won and Lost, kept on reopening; Won makes the main contact a customer, and works with no contact; probability and close date sent with a stage change are kept, and omitted ones follow the rules (D5); reopening keeps them a customer; D4; a failure rolls everything back |
| `crm/deals/test_positions.py` | move up, down, across, to top, middle, end and an empty column; out-of-range index; no entry for reordering; new and form-moved deals go to the top; no gaps after delete |
| `crm/activities/test_activities.py` | links to the main contact at logging time; no contact; later contact change leaves history; edit, delete, mark done; orphaned activities stay editable |
| `crm/*/test_delete.py`, one per record type | each delete keeps linked records; former organization name copied; orphaned deal saves; delete-impact counts; orphaned activities stay in recent activity and follow-ups |
| `test_listing.py` and `crm/*/test_list.py` | every search field, case and wildcards; every sortable column both ways, with stable ties; default sorts; paging limits and totals; each filter; organization counts and open value |
| `crm/activities/test_timelines.py` | newest first, paged; organization timeline combines both routes without duplicates; deal activity appears on its contact |
| `crm/pipeline/test_pipeline.py` | cards in order; column and open totals, Won and Lost excluded; late edges (yesterday, today, closed); move returns new totals |
| `crm/dashboard/test_dashboard.py` | every figure against hand-counted data: 12 month buckets including empty ones and year change, revenue, won and lost counts, win rate with no closed deals, change from zero, expected revenue rounding, funnel and the scope of the figures under it (D6), follow-up edges, recent activity |
| `test_seed.py` | counts and spread, customer rule (D1), 4 late, 4 overdue, 6 due soon, stage history matches current stage, no future activity times, repeatable, works on several dates |
| `test_database.py` | new file is seeded; existing or emptied data isn't reseeded; changes survive a restart; foreign keys on; reset works with an open connection; failed reset leaves data unchanged |
| `test_performance.py` | with 5,000 organizations and contacts, 500 deals and 5,000 activities, list, dashboard and pipeline responses are under 500ms |

### Frontend unit tests (Vitest)

| Area | Proves |
|---|---|
| Formatting | full and short money, including rounding at k and M; dollars to cents without float errors; dates don't shift by timezone |
| Late and overdue | today, yesterday, day 7, day 8, closed deals, done follow-ups |
| Board state | moves within and across columns; counts, value, expected revenue and late count; probability and close date; filtered drop position, including a column with no visible cards (D3); rollback restores the original; shared examples match the backend |
| Forms | required fields, email, URL, value and probability; Save disabled until valid; orphaned deal rule; stage change fills fields (D5); cents conversion; server errors shown by their field |
| Components | table URL state and 250ms search delay; delete dialog wording for zero, one and many; stage change and follow-up timeline entries; dashboard empty states |

### End-to-end tests (Playwright, `e2e/`)

Installed Chrome. The tests run in parallel, and each worker starts its own backend, database and frontend (`e2e/servers.ts`). A test relies only on records it creates or on a reset in its own spec file. Every test fails on any console error or uncaught page error, and on any request to an outside host.

| File | Walks through | Criterion |
|---|---|---|
| `start.spec.ts` | lands on the dashboard; every section has sample data | 1 |
| `organizations.spec.ts` | add, search, sort, page, edit; cancel and confirm delete; contacts and deals kept; former name shown; orphaned deal saved; reload | 2, 3 |
| `contacts.spec.ts` | the same for contacts, plus the status filter surviving reload and back; deals and activities kept; inline "Add new" organization | 2, 3 |
| `deals.spec.ts` | the same for deals; activities kept; late tag; stage change from the table's edit dialog, the deal form and the selector | 2, 3, 5 |
| `records.spec.ts` | each record page shows its linked records and links work | 3 |
| `pipeline.spec.ts` | drag across and within columns at top, middle and end, into empty and closed columns; reload; deals list shows stage and probability; Won side effects; totals change before the server replies; failed move rolls back; add in a column; late cards; filtered drag; keyboard drag | 4 |
| `activities.spec.ts` | log note, call and email from contact and deal; newest first on contact, deal and organization; follow-ups on the dashboard; mark done; edit and delete; stage entry on timeline and recent activity | 5 |
| `dashboard.spec.ts` | figures match values worked out from the API; line chart, bar chart and funnel render; winning a deal and adding a follow-up update them; "View all" | 6, 7 |
| `search.spec.ts` | top bar search opens each kind of record (D2) | spec layout |
| `persistence.spec.ts` | add, edit and delete, restart the backend, changes remain; run reset with the app running, sample data returns | 2 |

The failed-move test deliberately causes a network error, so it allows only that expected console message. `persistence.spec.ts` starts and stops its own backend.

### Checks by hand

| Check | Criterion |
|---|---|
| Use every section and action in Chrome as a salesperson would, with the console open; save a screenshot of each screen | 8 |
| Compare dashboard and pipeline with the Horizon mockups at 1440px; check all screens at 1024px and 1280px against the brand skill | 7 |
| From a fresh clone, follow only `docs/STATUS.md`; ideally by someone non-technical | 1 |
| With the network off, after installation, start the app and visit every screen | intent constraint |
| With the large dataset, check page loads against 200ms and drag the board with 500 deals | intent constraint |

The final report lists what passed, what failed and what wasn't checked, including any operating system not tried.

## Traceability

Every requirement ID in `docs/spec.md` and the phase that delivers it. Phase 8 proves everything end to end again, so it's listed only where it does the main work. A phase isn't done until the IDs it delivers have passing tests or, for checks by eye, a screenshot.

### Concerns and business rules

| ID | Requirement | Phase |
|---|---|---|
| C1 | Fonts bundled, work offline | 3; offline run in 8 |
| C2 | Deal organization can become empty; former name kept | 2 rules; 4 forms and display |
| C3 | Stage colors; Raspberry only for late and overdue | 3 tokens; 4 to 7 use |
| C4 | System-only `stage_change` activity | 2 rules; 5 timeline |
| C5 | `predev` runs `uv sync`; setup in STATUS | 1 script; 8 STATUS |
| C6 | Every deal on the board, scrolling columns, 500 deals | 2 performance test; 6 board and browser check |
| C7 | Moving a deal out of Won or Lost | 2 |
| C8 | Deal activity linked to the main contact when logged | 2 |
| C9 | Contact picker lists the deal organization's contacts first | 4 |
| C10 | Local date; plain dates and local date-times | 2 clock; 3 formatting |
| C11 | Funnel meaning and the scope of its figures (D6) | 2 figures; 7 visual |
| C12 | Schema from `create_all`, no migrations | 2 |
| BR1 | Stage change side effects; form prefill (D5) | 2 server; 4 deal form and Deals table; 5 stage selector; 6 board |
| BR2 | Hand-set probability kept until the stage changes | 2; 4 |
| BR3 | Reordering within a column | 2; 6 |
| BR4 | Adding a deal in a column, including Won and Lost (D4) | 2; 6 |
| BR5 | Deal activity also links the main contact | 2; 5 |
| BR6 | Deletes keep linked records; delete impact | 2 rules and API; 4 dialog |
| BR7 | Integer positions rewritten in one transaction | 2 |

### Architecture, commands, data model and API

| ID | Requirement | Phase |
|---|---|---|
| ARC-1 | Vite, `/api` proxy, FastAPI, SQLite | 1 |
| ARC-2 | SQLAlchemy Core, foreign keys on, database in `data/` | 1 layout; 2 |
| ARC-3 | Server data through TanStack Query | 3 |
| ARC-4 | Business rules on the server | 2 |
| LIB | Libraries table | 1 setup; then the phase that uses each |
| CMD-1 | `npm run dev` | 1 |
| CMD-2 | `npm test` runs all three suites | 1 |
| CMD-3 | `npm run seed`, with the app running or stopped | 1 placeholder; 2 working |
| CMD-4 | Tests use their own database | 1 |
| DM-1 to DM-4 | Organizations, contacts, deals (with late), activities (with overdue and upcoming) | 2 |
| DM-5 | Indexes | 2 |
| API-1 | List parameters and response shape | 2 |
| API-2 to API-8 | Organization, contact, deal, pipeline, activity, delete-impact and dashboard endpoints | 2 |
| API-9 | Standard errors, shown by their field | 2 server; 4 forms |

### Screens

| ID | Requirement | Phase |
|---|---|---|
| UI-LAY-1 | Top bar, tabs, "Add deal", widths, panels, page headers | 3 |
| UI-LAY-2 | Top bar search dropdown (D2) | 5 |
| UI-LAY-3 | 1280px and wider, works at 1024px | 3 built; 8 checked |
| UI-TBL-1 | Search, sort, pagination, row menu | 4 |
| UI-TBL-2 | State in the URL; empty states | 4 |
| UI-TBL-3 | Columns; contact status filter; Late tag | 4 |
| UI-REC-1 to UI-REC-3 | Organization, contact and deal pages, with the stage selector | 5 |
| UI-REC-4 | Timeline | 5 |
| UI-REC-5 | Log activity form | 5 |
| UI-FRM | Add and edit dialogs, pickers with "Add new", toasts | 4 |
| UI-DEL | Delete confirmation | 4 |
| UI-PIP-1 | Summary figures and filters (D3) | 6 |
| UI-PIP-2 | Columns, headers, cards, Won and Lost lists | 6 |
| UI-PIP-3 | Dragging and drop position | 6 |
| UI-PIP-4 | Optimistic moves, rollback, toasts | 6 |
| UI-PIP-5 | Add in a column, card opens deal, keyboard dragging | 6 |
| UI-DSH-1 to UI-DSH-5 | Line chart, follow-ups, figure tiles, funnel, bar chart | 7 |
| UI-DSH-6 | Recent activity and "View all" | 5 activity list page; 7 panel |
| UI-DSH-7 | Dashboard refreshed after any change | 7 |

### Brand, sample data, performance and testing

| ID | Requirement | Phase |
|---|---|---|
| BRD-1 | Tokens | 3 |
| BRD-2 | 4.5:1 contrast for text colors | 3 |
| BRD-3 | Font roles; money with currency | 3 |
| BRD-4 | Plain labels; no one-edge borders; gradient only in the line chart | 3 to 7; checked in 8 |
| SEED-1 | Fixed seed, dates relative to today | 2 |
| SEED-2 | Counts, spread and customer rule (D1) | 2 |
| PERF-1 | Search, sort and paging in SQL; under 200ms | 2 built; 8 measured |
| PERF-2 | Dashboard from aggregate queries | 2 |
| PERF-3 | pytest performance test under 500ms | 2 |
| TST-1 | pytest | 2, then each later phase |
| TST-2 | Vitest | 3 to 7 |
| TST-3 | Playwright per success criterion | 1 smoke; 4 to 7 per feature; 8 gaps |
| TST-4 | Hand walkthrough with screenshots | 8 |
