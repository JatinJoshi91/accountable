# Spec: the Accountable MVP

Requirements and design for the MVP described in `docs/intent.md`, built on the stack in `docs/TECH_STACK.md` and styled to the brand skill (`.claude/skills/brand/SKILL.md`). Where this spec makes a call the intent leaves open, it says so with **Decision**.

## Concerns

Reviewed on 2026-11-30: all decisions below are agreed, with changes to 2 and 6. Further decisions made while planning, agreed on 2026-12-01, are written into the sections they affect. After the review on 2026-12-01, the brand token table (to meet BRD-2) and the Deals table filters were updated to match the build.

Requirement IDs in square brackets are used by `docs/plan.md` to trace each requirement to the phase that delivers it. The concerns below are C1 to C12 and the business rules are BR1 to BR7, by their numbers.

1. **Fonts must work offline.** The brand fonts come from Google Fonts, but the app must work with no internet connection. **Decision:** bundle Instrument Sans, Instrument Serif and JetBrains Mono with the `@fontsource` npm packages instead of linking to Google Fonts.
2. **A deal's organization is required, but deleting an organization leaves its deals with none.** **Agreed:** the organization column is nullable in the database. The add form requires one. The edit form requires one only while the deal has one, so an orphaned deal can be edited and saved without an organization. For the audit trail, when an organization is deleted its name is copied to each of its deals' `former_organization_name`, and orphaned deals show "No organization (was Acme Ltd)". It's read-only and never shown as a link.
3. **Six pipeline stages, five brand colors.** The brand gives Sea Green, Marigold, Coral, Cerulean, Raspberry in that order, and Raspberry is also the alert color, which we need for late deals and overdue follow-ups. **Decision:** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost a neutral grey. Raspberry is kept for "late" and "overdue" only, so it always means "needs attention".
4. **Stage changes are timeline entries but not one of the three activity types.** **Decision:** store them as activities with a fourth, system-only type `stage_change`. They can't be created or edited by hand, have no follow-up, and can be deleted like other activities.
5. **"One command" still needs prerequisites.** A non-technical user needs Node.js 24+ and uv installed, plus `npm install` once. **Decision:** `npm run dev` runs `uv sync` itself (via a `predev` script), and `docs/STATUS.md` lists the two installs and `npm install` as one-time setup. Fully hiding the setup would need an installer, which is out of scope.
6. **How many deals the board must handle.** **Agreed:** the MVP is sized for a few hundred deals (organizations, contacts and activities stay at a few thousand), and `docs/intent.md` now says so. The board shows every card in every column, Won and Lost included, with no paging. Columns scroll on their own when they're taller than the screen. Checked with a performance test on 500 deals.
7. **Moving a deal back out of Won or Lost** isn't covered. **Decision:** the close date stays as it was (still editable), the contact stays a customer, the probability takes the new stage's default, and a timeline entry is added as usual.
8. **An activity logged on a deal is linked to the deal's main contact at the moment it's logged.** If the deal's main contact changes later, past activities keep their original contact. Logging on a deal with no main contact links it to the deal only.
9. **A deal's main contact may belong to a different organization** than the deal. **Decision:** allowed. The contact picker lists the deal's organization's contacts first, then everyone else.
10. **"Today" and "overdue"** depend on a timezone. **Decision:** the server uses the local machine's date. Close dates and follow-up dates are plain dates; activity times are local date-times.
11. **The funnel's meaning** is left to the designer. **Decision:** for each stage from New to Won, the total value of deals created in the last 12 months whose current stage is that stage or later. Lost deals are left out. This shows how much value "reaches" each stage. The figures under the bars have their own scope (see Dashboard), so the Won bar can differ from the won value under it.
12. **No migrations.** The schema is created on first start with SQLAlchemy `metadata.create_all`. Later schema changes before Supabase will need either a reset (`npm run seed`) or Alembic. Fine for the MVP; worth knowing.

## Scope

In: the five sections, four record types, deletes that keep linked records, activities and follow-ups, automatic stage-change entries, sample data, the reset command, light mode on laptop and desktop screens.

Out (from the intent): sign-in, users, dark mode, phone layout, AI, integrations, other currencies, extra reports, tags, custom fields, editable stages, import and export.

## Architecture

**[ARC-1]**

```
browser  ->  Vite dev server (frontend/, port 5173)  --/api proxy-->  FastAPI (backend/, port 8000)  ->  SQLite (data/accountable.db)
```

- **[ARC-2] Backend**: FastAPI, Pydantic models for requests and responses, SQLAlchemy Core (no ORM, no raw SQL). SQLite with `PRAGMA foreign_keys=ON` on every connection. The database file lives in `data/` (git-ignored). If the file is new, the server creates the tables and loads the sample data.
- **[ARC-3] Frontend**: React, TypeScript, Vite, React Router. All server data goes through TanStack Query, which handles caching, refetching after changes and optimistic updates.
- **[ARC-4] Business rules live in the backend**: stage-change side effects, probabilities, positions, delete behavior and dashboard figures are computed on the server, so the tables, board and dashboard always agree.

### Libraries [LIB]

| Need | Library |
|---|---|
| Data fetching and cache | `@tanstack/react-query` |
| Tables | `@tanstack/react-table` (server-side sort, search, pagination) |
| Charts | `recharts` |
| Drag and drop | `@dnd-kit/core`, `@dnd-kit/sortable` |
| Forms and validation | `react-hook-form`, `zod` |
| Dialogs, menus, selects | `@radix-ui/react-*` primitives |
| Styling | Tailwind CSS v4, with brand tokens as CSS variables |
| Dates | `date-fns` |
| Icons | `lucide-react` |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Running both servers | `concurrently` |
| Backend | `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic` |
| Tests | `vitest`, `@testing-library/react`, `pytest`, `httpx`, `@playwright/test` |

### Commands

Root `package.json`, with `frontend/` as an npm workspace:

- **[CMD-1]** `npm run dev`: `uv sync`, then backend and frontend together with `concurrently`. Opens on the dashboard at `http://localhost:5173`.
- **[CMD-2]** `npm test`: backend pytest, frontend Vitest, then Playwright. Fails if any fails.
- **[CMD-3]** `npm run seed`: drops and recreates the tables and loads the sample data. Works whether or not the app is running.

**[CMD-4]** Tests set `ACCOUNTABLE_DB` to a file of their own, so they never touch `data/accountable.db`.

## Data model

All tables have `id` (integer primary key), `created_at` and `updated_at`.

### organizations [DM-1]

| Column | Type | Rules |
|---|---|---|
| name | text | required, max 200 |
| website | text | optional, URL |
| industry | text | optional |
| notes | text | optional |

### contacts [DM-2]

| Column | Type | Rules |
|---|---|---|
| first_name | text | required |
| last_name | text | optional |
| email | text | optional, valid email |
| phone | text | optional |
| job_title | text | optional |
| organization_id | FK organizations | optional, `ON DELETE SET NULL` |
| status | enum `lead`, `qualified`, `customer` | required, default `lead` |

### deals [DM-3]

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| organization_id | FK organizations | required on create, and on edit while the deal has one; nullable in the database, `ON DELETE SET NULL` |
| former_organization_name | text | set when the deal's organization is deleted, for the audit trail; read-only |
| contact_id | FK contacts | optional, `ON DELETE SET NULL` |
| stage | enum `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` | required, default `new` |
| value_cents | integer | required, >= 0, US dollars in cents |
| probability | integer 0 to 100 | defaults to the stage's usual probability |
| close_date | date | required |
| position | integer | order within the stage's column, 0 at the top |

Stage defaults: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.

A deal is **late** when its stage is open (not Won or Lost) and its close date is before today.

### activities [DM-4]

| Column | Type | Rules |
|---|---|---|
| type | enum `note`, `call`, `email`, `stage_change` | `stage_change` is system-only |
| contact_id | FK contacts | optional, `ON DELETE SET NULL` |
| deal_id | FK deals | optional, `ON DELETE SET NULL` |
| description | text | required for note, call and email |
| occurred_at | datetime | required, defaults to now |
| follow_up_date | date | optional, not allowed on `stage_change` |
| follow_up_done | boolean | default false |
| from_stage, to_stage | stage enum | set only on `stage_change` |

At least one of contact and deal is required when an activity is created. Either may later become empty through a delete. An activity that has lost both can still be edited and marked done.

An open follow-up is **overdue** when its date is before today, and **due in the next 7 days** when its date is from today to today plus 7.

**[DM-5]** Indexes: every foreign key, `deals(stage, position)`, `deals(close_date)`, `activities(occurred_at)`, `activities(follow_up_date, follow_up_done)`, `contacts(status)`.

## Business rules

1. **Changing a deal's stage** (from the board, the deal form or the table), in one transaction:
   - probability becomes the new stage's default, even if it was set by hand before;
   - a `stage_change` activity "Moved from Proposal to Negotiation" is added, linked to the deal and its main contact, at the current time;
   - moving to Won or Lost sets the close date to today;
   - moving to Won sets the main contact's status to customer, if there is one;
   - the deal goes to the position it was dropped at, or the top of the new column if changed from a form.

   In the edit form, picking a new stage fills in its default probability, and today's date for Won or Lost, straight away. Either can be changed before saving. The server keeps a `probability` or `close_date` sent with the stage change, and applies the rules above to whichever is left out. The board and the stage selector send only the stage.
2. **Changing probability by hand** keeps it until the next stage change. Saving the edit form without changing the stage leaves probability as entered.
3. **Reordering within a column** changes positions only. No timeline entry.
4. **Adding a deal in a column** creates it at that stage, at the top of the column, with that stage's probability. This includes Won and Lost: the close date defaults to today and can be changed, and a deal added as Won makes its main contact a customer. No timeline entry is added, since the deal hasn't moved. The same applies to a deal added as Won or Lost from any add form.
5. **Logging an activity on a deal** links it to the deal's main contact as well, if there is one.
6. **Deletes** keep linked records, as the foreign keys above do. Deleting an organization first copies its name to its deals' `former_organization_name`. Before deleting, the API's `GET /api/{kind}/{id}/delete-impact` returns counts for the confirm dialog, for example "Acme Ltd has 4 contacts and 3 deals. They will be kept, with no organization."
7. **Positions** are stored as integers. A move rewrites the positions of the affected column(s) in the same transaction. At a few hundred deals this is fast enough and simpler than fractional keys.

## API

JSON under `/api`. Money is sent as `value_cents`; the frontend formats it.

**[API-1]** List endpoints take `q` (search), `sort` (column), `order` (`asc` or `desc`), `page` and `page_size` (default 25, max 100), and return `{ items, total, page, page_size }`. Search is case-insensitive and matches any of the listed fields.

| Method and path | Notes |
|---|---|
| [API-2] `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | search: name, website, industry. Rows include contact and deal counts. |
| [API-2] `GET /organizations/{id}/timeline` | activities whose deal or contact belongs to the organization, newest first, paginated |
| [API-3] `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | filter `status`; search: name, email, phone, job title, organization name |
| [API-3] `GET /contacts/{id}/timeline` | activities linked to the contact |
| [API-4] `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | filters `stage`, `organization_id`, `contact_id`, `late`; search: name, organization, contact |
| [API-4] `GET /deals/{id}/timeline` | activities linked to the deal |
| [API-4] `POST /deals/{id}/move` | body `{ stage, index }`; applies the stage rules if the stage changed; returns the deal and the new board totals |
| [API-5] `GET /pipeline` | every deal as a card in its column, per-column count, value and expected revenue, and board totals for open deals |
| [API-6] `GET/POST /activities`, `PATCH/DELETE /activities/{id}` | filters `contact_id`, `deal_id`, `follow_up` (`overdue`, `upcoming`) |
| [API-7] `GET /{kind}/{id}/delete-impact` | counts of linked records |
| [API-8] `GET /dashboard` | everything the dashboard shows, in one call |

**[API-9]** Errors use FastAPI's standard shape. Validation errors are shown next to the field they belong to.

## Screens

The chosen design is **Horizon**: `docs/mockups/horizon-dashboard.html` and `docs/mockups/horizon-pipeline.html`, with screenshots beside them. Build the dashboard and pipeline to match. The other two mockups (Ledger, Cockpit) are kept for reference only.

### Layout

- **[UI-LAY-1]** A top bar in a white rounded panel, floating on the page background (no line under it): the Accountable mark and name, then tabs for Dashboard, Organizations, Contacts, Deals, Pipeline, then search and "Add deal" on the right. The active tab is Midnight with white text.
- **[UI-LAY-2]** The top bar search ("Search everything") opens a dropdown with up to 5 matching organizations, contacts and deals each, using the three list endpoints with `q`. Picking a result opens its page.
- **[UI-LAY-1]** Page content is centred with a maximum width of 1360px (1440px on the pipeline, so all six columns fit).
- **[UI-LAY-1]** The page area is `#F0F4F5`. Content sits in white panels, rounded 12px, no outline, soft shadow.
- **[UI-LAY-1]** Each page has a header with its title and the main action ("Add deal").
- **[UI-LAY-3]** Designed for screens 1280px and wider; works down to 1024px.

### Tables (Organizations, Contacts, Deals)

- **[UI-TBL-1]** Above the table: search box (debounced 250ms), filters, "Add" button.
- **[UI-TBL-1]** Sortable headings show the current direction. Default sorts: organizations by name, contacts by name, deals by close date.
- **[UI-TBL-1]** Each row has edit and delete in a row menu. Clicking the row opens the record's page.
- **[UI-TBL-1]** Pagination below: page size, "Showing 26 to 50 of 412", previous and next.
- **[UI-TBL-2]** Search, sort, filter and page are kept in the URL, so refresh and back keep them.
- **[UI-TBL-2]** Empty states say what's missing and offer the add button.

**[UI-TBL-3]** Columns:
- **Organizations**: name, industry, website, contacts, open deals, open value.
- **Contacts**: name, organization, job title, email, phone, status (as a tag). A status filter: All, Leads, Qualified, Customers.
- **Deals**: name, organization, main contact, stage (colored tag), value, probability, expected revenue, close date. Late deals show a Raspberry "Late" tag next to the close date. A stage filter (All stages or one stage) and a "Late only" filter.

### Record pages

Two columns: details on the left, timeline on the right.

- **[UI-REC-1] Organization**: details with edit and delete, then its contacts and its deals as compact lists with add buttons. Timeline combines activities from its contacts and deals.
- **[UI-REC-2] Contact**: details including organization link and status, its deals, then "Log activity" and the timeline.
- **[UI-REC-3] Deal**: details including stage, value, probability, expected revenue, close date (with "Late" if late), organization and main contact links, a stage selector, then "Log activity" and the timeline.

**[UI-REC-4] Timeline**: newest first, each entry with a type icon, description, time, and links to the contact and deal it belongs to. Stage changes are shown smaller, with the two stage colors. Follow-ups show their date and a "Mark done" checkbox; overdue ones are Raspberry. Each entry has edit and delete (delete only for stage changes). Loads 20 at a time with "Show more".

**[UI-REC-5] Log activity** form: type (note, call, email as a segmented control), description, when (defaults to now), optional follow-up date.

### Forms [UI-FRM]

Add and edit open in a dialog. Pickers for organization and contact are searchable selects that also offer "Add new" inline. Money is entered in dollars. Save is disabled until required fields are filled. After saving, a short toast confirms ("Deal saved").

### Delete confirmation [UI-DEL]

A dialog naming the record and what happens to linked records, using the delete-impact counts. Buttons: "Cancel" and a Raspberry "Delete".

### Pipeline

- **[UI-PIP-1]** Above the board, on the page background: the page title, then open deals, open value, expected revenue and the number of late deals (in Raspberry) as figures, with filter chips ("Late only", close date) on the right. The close date choices are any, this month, next month and the next 90 days. Filters change which cards show, never the totals. A card dropped while a filter is on goes just before the visible card below the drop point, or just after the last visible card if dropped at the end. In a column with no visible cards it goes to the top.
- **[UI-PIP-2]** Six columns, left to right: New, Qualified, Proposal, Negotiation, Won, Lost. The four open columns share the width; Won and Lost are narrow (about 210px).
- **[UI-PIP-2]** Each column header is a block filled with its stage color (Midnight text; white text on Negotiation and Won): stage name, deal count, total value, and for open stages "Expected US$… · 25%".
- **[UI-PIP-2]** Open-stage cards: deal name and organization, a "Late" tag top right when late, value in large figures, "probability · expected US$…", then the main contact (or "No main contact") and the close date, in Raspberry when late. An "Add deal" row ends each open column.
- **[UI-PIP-2]** Won and Lost hold every closed deal as compact rows (name, value, close date) in one panel that scrolls. They are still drop targets.
- **[UI-PIP-4]** After a move, a short toast confirms what changed, for example "Cold-chain monitoring moved to Negotiation. Probability set to 75%." 
- **[UI-PIP-3]** Drag a card between columns or within a column; the drop position is kept. While dragging, a placeholder shows where it will land.
- **[UI-PIP-4]** Moves are optimistic: the card and all totals update at once, the server call follows, and on failure the board rolls back with an error toast.
- **[UI-PIP-5]** "+" in each column header adds a deal at that stage.
- **[UI-PIP-5]** Clicking a card opens the deal's page.
- **[UI-PIP-5]** Keyboard dragging works through dnd-kit's keyboard sensor.

### Dashboard

No greeting or tagline. From top to bottom: the chart and follow-ups, the four figures, then the funnel, won and lost, and recent activity.

**Top row**, two panels side by side (about two thirds and one third):

- **[UI-DSH-1] Revenue won by month** (left): the **line chart** of revenue won per month over the rolling 12 months, by close date. Sea Green line, light area fill, the current month labelled, values on hover.
- **[UI-DSH-2] Follow-ups** (right). Summary tags ("4 overdue", "6 due this week"), then overdue first (oldest first), then due in the next 7 days (soonest first). Each row has a date chip (Raspberry when overdue), the description, the contact and deal, and a "Done" checkbox. Follow-ups whose contact and deal were both deleted still show, marked "No longer linked". The list scrolls inside the panel if it's longer than the chart.

**[UI-DSH-3] Figures row**, four equal tiles across the full width of the page, each filled with a stage color in funnel order so they match the sales funnel below:

| Tile | Color | Shows |
|---|---|---|
| Won this month | Sea Green, Midnight text | revenue won this month, with change from last month |
| Won, last 12 months | Marigold, Midnight text | revenue won over 12 months, with the number of deals won |
| Win rate, 12 months | Coral, Midnight text | won divided by won plus lost, by close date, with the won and lost counts |
| Expected revenue | Cerulean, white text | value times probability over open deals, with "of US$… open" |

**Bottom row**, three panels:

- **[UI-DSH-4] Sales funnel**, the pipeline visual (the design from the Ledger mockup). One horizontal bar per stage from New to Won, in its stage color, width in proportion to the value reaching that stage (see Concerns 11), with the deal count beside the stage name. Under each open stage: "Open now US$… · expected US$…". Underneath: open value, expected revenue and won value. "Open now", open value and expected revenue cover all open deals, whenever they were created, so they match the pipeline. The won value underneath is by close date over the 12 months, matching the "Won, last 12 months" tile.
- **[UI-DSH-5] Won and lost**: the **bar chart** of deals won and lost per month over the same 12 months, Sea Green and grey bars, with "Won this month" and "Lost this month" counts below.
- **[UI-DSH-6] Recent activity**: the newest activities, including stage changes, as a timeline with a dot per entry (in the new stage's color for stage changes), links to the contact or deal, the type and the time. "View all" opens the full list, a page of all activities with no tab of its own.

**[UI-DSH-7]** All figures come from `GET /dashboard`, which is refetched after any change, so a deal marked won or a new follow-up shows straight away.

## Brand application

**[BRD-1]** Tokens in `frontend/src/styles/tokens.css`:

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, dialogs |
| `--ink` | `#073B4C` | text, active tab, Won |
| `--sea-green` | `#06D6A0` | primary buttons (Midnight text), New, positive figures |
| `--marigold` | `#FFC145` | Qualified |
| `--coral` | `#F78C6B` | Proposal |
| `--cerulean` | `#118AB2` | Negotiation, information (white text, bold or large only) |
| `--cerulean-text` | `#0E7194` | links, Cerulean used as text (Cerulean itself is 3.96:1 on white) |
| `--raspberry` | `#EF476F` | late, overdue, delete (white text, bold or large only) |
| `--sea-green-text` | `#037A5B` | Sea Green used as text |
| `--marigold-text` | `#8A5A00` | Marigold used as text |
| `--coral-text` | `#B4492A` | Coral used as text |
| `--muted` | `#52737E` | secondary text (the brand's #5B7C87 is 4.49:1 on white, just under BRD-2) |
| `--lost` | `#9DB0B6` | Lost column, lost bars |

**[BRD-2]** Text variants are checked for at least 4.5:1 contrast on white during the build.

- **[BRD-3]** Instrument Sans for everything; Instrument Serif only for the occasional empty-state line (never on the dashboard); JetBrains Mono for money, counts, percentages, dates in tables and IDs, with tabular figures.
- **[BRD-3]** Money always shows the currency: `US$12,500` in tables and cards, `US$1.2M` in chart axes and tiles where space is short.
- **[BRD-4]** Labels are short and plain: "Add deal", "Log activity", "Mark done". No exclamation marks.
- **[BRD-4]** No one-edge borders on panels, no line along the top of the page, gradients kept to the line chart's area fill.

## Sample data

**[SEED-1]** Generated by `backend/accountable/seed.py` with a fixed random seed, so it's the same every time, but with dates relative to today, so the dashboard always looks current.

- **[SEED-2]** 25 organizations across about 8 industries (software, manufacturing, healthcare, retail, logistics, finance, education, hospitality), with realistic names and websites on reserved domains (`.example`).
- **[SEED-2]** 60 contacts: about 25 leads, 15 qualified, 20 customers; 5 with no organization.
- **[SEED-2]** 40 deals: about 6 New, 6 Qualified, 6 Proposal, 5 Negotiation, 12 Won and 5 Lost. Won and Lost spread across the past 12 months; open deals closing over the next 4 months, with 4 already late. Values from US$2,000 to US$150,000. Every Won deal's main contact is a customer, and every customer belongs to an organization with at least one Won deal.
- **[SEED-2]** 150 activities over the past 12 months, including a stage-change entry for each step each deal has taken, about 12 open follow-ups with 4 overdue and 6 due in the next 7 days, and some done ones.

## Performance

- **[PERF-1]** Tables are paginated, searched and sorted in SQL, so page loads stay under 200ms with 5,000 organizations, contacts and activities and 500 deals.
- **[PERF-2]** Dashboard figures are computed with aggregate queries, not by loading rows.
- **[PERF-3]** A pytest performance test seeds 5,000 organizations and contacts, 500 deals and 5,000 activities and checks list, dashboard and pipeline responses stay under 500ms.

## Testing

- **[TST-1] Backend (pytest)**: every business rule above, delete behavior, search, sort, pagination, dashboard figures against hand-counted fixtures, the seed's counts and spread, the performance test.
- **[TST-2] Frontend (Vitest)**: money and date formatting, late and overdue logic, the board's optimistic total recalculation, form validation.
- **[TST-3] End to end (Playwright with installed Chrome)**: starts the app on a test database and walks each success criterion in `docs/intent.md`: adding, searching, sorting, editing and deleting each record type; the contact status filter; dragging between and within columns and checking positions after reload; Won side effects; logging activities and follow-ups and seeing them on every timeline and the dashboard; reset. Each test fails on any browser console error.
- **[TST-4]** Criterion 8 (a person using it end to end and checking each screen by eye) is done by hand before calling the MVP finished, with screenshots of each screen.

## Build order

1. Repo scaffolding: workspaces, `npm run dev`, `npm test`, `npm run seed`, empty pages.
2. Backend schema, rules, API and seed, with pytest.
3. Layout, brand tokens, fonts.
4. Tables and forms for the three record types, with delete confirmation.
5. Record pages, timelines and activities.
6. Pipeline board.
7. Dashboard.
8. Playwright suite, performance check, hand walkthrough, `docs/STATUS.md` updated with how to run it.
