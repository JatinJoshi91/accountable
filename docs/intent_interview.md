# Intent interview

Questions asked while clarifying `docs/intent.md`, the options offered, and the answers chosen. The decisions themselves are written into `intent.md`; this file records what was asked and what was turned down.

## Round 1: how records relate

**When an organization is deleted, what should happen to its contacts and deals?**
- **Chosen:** Keep, unlink. Contacts and deals stay, with no organization; the confirm dialog says how many.
- Delete them too, along with their activities.
- Block deletion while it has contacts or deals.

**Which links are required when adding a record?**
- **Chosen:** A contact's organization is optional; a deal needs an organization, its main contact is optional.
- All optional; only names required.
- All required: contacts need an organization, deals need an organization and a main contact.

**Should Won and Lost appear as columns on the pipeline board?**
- **Chosen:** All six columns, with Won and Lost left out of the open totals and expected revenue.
- Four open columns plus Won/Lost drop zones; closed deals leave the board.
- Open stages only; won or lost is set from the deal page or table.

**When a deal moves to Won or Lost, what should happen automatically?** (multiple choice)
- **Chosen:** Close date set to today (still editable).
- **Chosen:** Winning makes the main contact a customer.
- Nothing automatic.

## Round 2: numbers and timelines

**What should each stage's usual probability of close be?**
- **Chosen:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100%, Lost 0%.

**When an activity is logged on a deal, should it also appear on the deal's main contact's timeline?**
- **Chosen:** Yes, on both timelines.
- Only on the record it was logged on.

**Which follow-ups count as "coming up" on the dashboard?**
- **Chosen:** Overdue, then due in the next 7 days.
- Overdue, then due in the next 14 days.
- Every open follow-up.

**How far back should the dashboard's month-by-month charts go?**
- **Chosen:** A rolling 12 months ending with the current month.
- A rolling 6 months.
- Year to date.

## Round 3: loose ends

**When a contact or deal is deleted, what happens to its activities and links?**
- **Chosen:** Keep everything. Activities stay; deals that lose their main contact carry on without one.
- Delete its own activities, unlink the rest.

**How much data should it handle, and how much sample data should it ship with?**
- **Chosen:** Thousands of records, with paginated tables. Sample data of about 25 organizations, 60 contacts, 40 deals and 150 activities.
- Hundreds of records, no pagination. Sample data of about 10 organizations, 25 contacts, 15 deals and 50 activities.

**Should an organization's page also show a timeline of activity across its contacts and deals?**
- **Chosen:** Yes, a combined timeline.
- No, just its contacts and deals.

## Changes after the spec

- Scale for deals lowered to a few hundred (other records stay at a few thousand), so the pipeline board can show every card.
- A deal whose organization was deleted can be edited and saved without one.

## Follow-up note

Because deleting keeps activities, an activity can end up linked to no contact and no deal. `intent.md` says such activities still appear in the dashboard's recent activity and follow-ups.
