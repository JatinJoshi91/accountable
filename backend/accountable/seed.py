"""Sample data, first-start loading and the `npm run seed` entry point.

The data comes from a fixed random seed, so it is the same every time, but its
dates are relative to today, so the dashboard always looks current.
"""

from __future__ import annotations

import random
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from accountable import clock, db
from accountable.crm.deals.stages import DEFAULT_PROBABILITY, STAGES, stage_change_text

RANDOM_SEED = 20261130

ORGANIZATIONS = [
    # name, industry, domain. The first eight have won deals, so they hold every customer.
    ("Ironridge Manufacturing", "Manufacturing", "ironridge.example"),
    ("Atlas Analytics", "Software", "atlas-analytics.example"),
    ("Harbor Health Group", "Healthcare", "harborhealth.example"),
    ("Brightline Retail", "Retail", "brightline.example"),
    ("Northwind Logistics", "Logistics", "northwind.example"),
    ("Meridian Credit Union", "Finance", "meridiancu.example"),
    ("Westbrook College", "Education", "westbrook.example"),
    ("Saffron Hospitality", "Hospitality", "saffronhotels.example"),
    ("Cobalt Freight", "Logistics", "cobaltfreight.example"),
    ("Pinecrest Insurance", "Finance", "pinecrest.example"),
    ("Copperleaf Home", "Retail", "copperleaf.example"),
    ("Bluewater Dental", "Healthcare", "bluewaterdental.example"),
    ("Granite Peak Software", "Software", "granitepeak.example"),
    ("Silverline Foods", "Manufacturing", "silverlinefoods.example"),
    ("Lakeside Clinics", "Healthcare", "lakesideclinics.example"),
    ("Summit Learning Trust", "Education", "summitlearning.example"),
    ("Redwood Hotels", "Hospitality", "redwoodhotels.example"),
    ("Orbit Payments", "Finance", "orbitpay.example"),
    ("Kestrel Robotics", "Manufacturing", "kestrelrobotics.example"),
    ("Juniper Outfitters", "Retail", "juniperoutfitters.example"),
    ("Quayside Shipping", "Logistics", "quayside.example"),
    ("Nimbus Cloudworks", "Software", "nimbuscloud.example"),
    ("Elmstead Academy", "Education", "elmstead.example"),
    ("Harvest Table Group", "Hospitality", "harvesttable.example"),
    ("Vantage Wealth Partners", "Finance", "vantagewealth.example"),
]
WON_ORGS = 8

ORG_NOTES = [
    "Prefers quarterly business reviews in person.",
    "Procurement needs three quotes for anything over US$25,000.",
    "Budget year starts in April.",
    None,
    "Introduced through a referral from an existing customer.",
    None,
]

FIRST_NAMES = [
    "Tom", "Maya", "Daniel", "Grace", "Laura", "Priya", "Omar", "Ben", "Sofia", "Ethan",
    "Hannah", "Ana", "Marcus", "Chloe", "Ravi", "Elena", "James", "Aisha", "Lucas", "Mei",
    "Noah", "Isabel", "Samuel", "Zoe", "Victor", "Nadia", "Felix", "Ingrid", "Kofi", "Lena",
    "Mateo", "Yuki", "Oliver", "Fatima", "Henrik", "Clara", "Diego", "Amara", "Jonas", "Rosa",
]
LAST_NAMES = [
    "Becker", "Chen", "Okafor", "Liu", "Mendes", "Raman", "Haddad", "Carter", "Rossi", "Brooks",
    "Price", "Silva", "Novak", "Dubois", "Iyer", "Petrova", "Walsh", "Khan", "Moreau", "Tanaka",
    "Fischer", "Garcia", "Osei", "Lindqvist", "Murphy", "Costa", "Nakamura", "Adeyemi", "Kowalski", "Ruiz",
]
JOB_TITLES = [
    "Operations Director", "Head of IT", "Procurement Manager", "Finance Director", "CEO",
    "Office Manager", "Head of Sales", "Project Lead", "IT Manager", "Chief Operating Officer",
    "Practice Manager", "Store Operations Lead", "Facilities Manager", None,
]

DEAL_NAMES = [
    "Plant floor tablets", "Data warehouse migration", "Clinic scheduling pilot", "POS refresh, 12 stores",
    "Warehouse scanners rollout", "Branch kiosks", "Student portal upgrade", "Kitchen display systems",
    "Fleet telematics", "Claims workflow", "Ecommerce replatform", "Patient intake forms",
    "Supplier portal", "Annual support renewal", "Telehealth add-on", "Loyalty programme",
    "Route optimisation", "Treasury dashboard", "Room service app", "MES integration",
    "Enterprise licence, 3 years", "Multi-site rollout", "Cold-chain monitoring", "Campus Wi-Fi analytics",
    "Inventory forecasting", "Store analytics suite", "Payroll integration", "Dock scheduling",
    "Reporting pack", "Booking engine", "Guest Wi-Fi upgrade", "Imaging archive",
    "Bulk SMS", "Fleet cameras", "LMS licences", "Robot cell maintenance",
    "Payment gateway upgrade", "Menu engineering tool", "Wealth client portal", "Shipping label automation",
]

NOTES = [
    "Budget confirmed for next quarter",
    "Asked for references from a similar customer",
    "Legal reviewing the contract terms",
    "Wants a phased rollout across sites",
    "Decision expected after the board meeting",
    "Raised concerns about the migration timeline",
]
CALLS = [
    "Discovery call, three sites in scope",
    "Walked through pricing tiers",
    "Intro call with the operations team",
    "Checked in on the pilot results",
    "Call about the renewal date",
    "Talked through the implementation plan",
]
EMAILS = [
    "Sent revised proposal",
    "Shared two customer references",
    "Sent the security questionnaire",
    "Followed up on the signed order form",
    "Sent case study",
    "Shared the onboarding checklist",
]
FOLLOW_UP_TEXTS = [
    ("call", "Call back about revised pricing"),
    ("email", "Send case study"),
    ("call", "Confirm site visit date"),
    ("email", "Chase signed order form"),
    ("call", "Demo for clinical leads"),
    ("email", "Share security questionnaire"),
    ("call", "Intro call with finance"),
    ("note", "Prepare renewal options"),
    ("email", "Send updated quote"),
    ("call", "Check pilot feedback"),
    ("note", "Draft rollout plan"),
    ("email", "Send contract for signature"),
]

# Open follow-ups, in days from today: 4 overdue, 6 in the next 7 days, 2 later.
OPEN_FOLLOW_UP_DAYS = [-10, -6, -3, -1, 0, 1, 2, 3, 5, 7, 12, 20]
DONE_FOLLOW_UPS = 8
OTHER_ACTIVITIES = 150


@dataclass
class SeedDeal:
    name: str
    org: int
    contact: int | None
    stage: str
    value_cents: int
    close_date: date
    created_at: datetime
    path: list[str] = field(default_factory=list)
    step_times: list[datetime] = field(default_factory=list)


def _at(day: date, rng: random.Random, now: datetime) -> datetime:
    """A working-hours time on `day`, never later than now."""
    moment = datetime.combine(day, time(rng.randint(8, 17), rng.randint(0, 59)))
    return min(moment, now)


def _month_back(today: date, months: int) -> date:
    year, month = today.year, today.month - months
    while month <= 0:
        year, month = year - 1, month + 12
    return date(year, month, 1)


def _closed_date(today: date, months_back: int, rng: random.Random) -> date:
    first = _month_back(today, months_back)
    last_day = today.day if months_back == 0 else 28
    return first + timedelta(days=rng.randint(0, last_day - 1))


def build(today: date, now: datetime) -> dict[str, list[dict]]:
    """Builds every row of sample data, without touching the database."""
    rng = random.Random(RANDOM_SEED)

    # Organizations, created over the past 13 to 18 months.
    orgs = []
    for i, (name, industry, domain) in enumerate(ORGANIZATIONS):
        created = now - timedelta(days=400 + i * 5, hours=rng.randint(0, 8))
        orgs.append(
            {
                "id": i + 1,
                "name": name,
                "website": f"https://{domain}",
                "industry": industry,
                "notes": ORG_NOTES[i % len(ORG_NOTES)],
                "created_at": created,
                "updated_at": created,
            }
        )

    # Contacts: 20 customers at the won organizations, 40 leads and qualified contacts elsewhere,
    # 5 of them with no organization.
    names = [(f, l) for f in FIRST_NAMES for l in LAST_NAMES]
    rng.shuffle(names)
    names = names[:60]
    contact_orgs: list[int | None] = [i % WON_ORGS for i in range(20)]
    contact_orgs += [WON_ORGS + (i % (len(ORGANIZATIONS) - WON_ORGS)) for i in range(17)]
    contact_orgs += [rng.randrange(len(ORGANIZATIONS)) for _ in range(18)]
    contact_orgs += [None] * 5
    statuses = ["customer"] * 20
    others = ["lead"] * 25 + ["qualified"] * 15
    # Keep two of each status among those with no organization, so the filter shows all kinds.
    other_statuses = others[:22] + others[25:37] + ["lead", "lead", "lead", "qualified", "qualified", "qualified"]
    statuses += other_statuses
    contacts = []
    for i, ((first, last), org, status) in enumerate(zip(names, contact_orgs, statuses, strict=True)):
        domain = ORGANIZATIONS[org][2] if org is not None else "mail.example"
        created = now - timedelta(days=rng.randint(200, 390), hours=rng.randint(0, 8))
        contacts.append(
            {
                "id": i + 1,
                "first_name": first,
                "last_name": last,
                "email": f"{first.lower()}.{last.lower()}@{domain}",
                "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
                "job_title": rng.choice(JOB_TITLES),
                "organization_id": orgs[org]["id"] if org is not None else None,
                "status": status,
                "created_at": created,
                "updated_at": created,
            }
        )

    def contacts_at(org: int, status: set[str]) -> list[int]:
        return [
            c["id"]
            for c in contacts
            if c["organization_id"] == org + 1 and c["status"] in status
        ]

    # Deals.
    deal_names = DEAL_NAMES[:]
    rng.shuffle(deal_names)
    seed_deals: list[SeedDeal] = []

    def value() -> int:
        return rng.randrange(2_000, 150_001, 100) * 100

    # Every deal's history starts inside the 12-month window the dashboard shows.
    window_start = _month_back(today, 11)

    def created_before(close: date, days: int) -> datetime:
        return datetime.combine(max(close - timedelta(days=days), window_start), time(8))

    won_months = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11]
    for i, months_back in enumerate(won_months):
        org = i % WON_ORGS
        close = _closed_date(today, months_back, rng)
        seed_deals.append(
            SeedDeal(
                name=deal_names.pop(),
                org=org,
                contact=rng.choice(contacts_at(org, {"customer"})),
                stage="won",
                value_cents=value(),
                close_date=close,
                created_at=created_before(close, rng.randint(45, 120)),
                path=["new", "qualified", "proposal", "negotiation", "won"],
            )
        )

    lost_from = ["new", "qualified", "proposal", "negotiation", "proposal"]
    for i, (months_back, last_open) in enumerate(zip([0, 2, 5, 8, 10], lost_from, strict=True)):
        org = WON_ORGS + i * 3
        close = _closed_date(today, months_back, rng)
        open_path = list(STAGES[: STAGES.index(last_open) + 1])
        seed_deals.append(
            SeedDeal(
                name=deal_names.pop(),
                org=org,
                contact=rng.choice(contacts_at(org, {"lead", "qualified"})),
                stage="lost",
                value_cents=value(),
                close_date=close,
                created_at=created_before(close, rng.randint(30, 90)),
                path=[*open_path, "lost"],
            )
        )

    open_counts = {"new": 6, "qualified": 6, "proposal": 6, "negotiation": 5}
    late_days = {"new": 9, "qualified": 4, "proposal": 16, "negotiation": 25}
    j = 0
    for stage, count in open_counts.items():
        for k in range(count):
            org = (j * 7 + 3) % len(ORGANIZATIONS)
            j += 1
            candidates = contacts_at(org, {"lead", "qualified", "customer"})
            contact = None if (k == count - 1 and stage in ("new", "qualified")) else rng.choice(candidates)
            close = (
                today - timedelta(days=late_days[stage])
                if k == 0
                else today + timedelta(days=rng.randint(4, 120))
            )
            path = list(STAGES[: STAGES.index(stage) + 1])
            seed_deals.append(
                SeedDeal(
                    name=deal_names.pop(),
                    org=org,
                    contact=contact,
                    stage=stage,
                    value_cents=value(),
                    close_date=close,
                    created_at=now - timedelta(days=rng.randint(20 + 15 * len(path), 200), hours=3),
                    path=path,
                )
            )

    # Stage history: each step between creation and the close date (or a day ago, if still open).
    for d in seed_deals:
        steps = len(d.path) - 1
        if d.stage in ("won", "lost"):
            end = _at(d.close_date, rng, now)
        else:
            end = now - timedelta(days=rng.randint(1, 10), hours=rng.randint(0, 6))
        span = end - d.created_at
        times = [d.created_at + span * (s + 1) / steps for s in range(steps - 1)]
        # Working hours, kept in order and never after the last step.
        times = sorted(min(t.replace(hour=rng.randint(8, 17), minute=rng.randint(0, 59)), end) for t in times)
        d.step_times = [t.replace(second=0, microsecond=0) for t in [*times, end]] if steps else []

    deals = []
    positions: dict[str, list[SeedDeal]] = {s: [] for s in STAGES}
    for d in seed_deals:
        positions[d.stage].append(d)
    position_of: dict[int, int] = {}
    for stage, column in positions.items():
        closed = stage in ("won", "lost")
        ordered = sorted(column, key=lambda d: d.close_date, reverse=closed)
        for p, d in enumerate(ordered):
            position_of[id(d)] = p

    activities: list[dict] = []

    def add_activity(**values) -> None:
        values.setdefault("follow_up_date", None)
        values.setdefault("follow_up_done", False)
        values.setdefault("from_stage", None)
        values.setdefault("to_stage", None)
        assert values["occurred_at"] <= now
        values["created_at"] = values["updated_at"] = values["occurred_at"]
        activities.append(values)

    for i, d in enumerate(seed_deals):
        deal_id = i + 1
        updated = d.step_times[-1] if d.step_times else d.created_at
        deals.append(
            {
                "id": deal_id,
                "name": d.name,
                "organization_id": d.org + 1,
                "former_organization_name": None,
                "contact_id": d.contact,
                "stage": d.stage,
                "value_cents": d.value_cents,
                "probability": DEFAULT_PROBABILITY[d.stage],
                "close_date": d.close_date,
                "position": position_of[id(d)],
                "created_at": d.created_at,
                "updated_at": updated,
            }
        )
        for s, moment in enumerate(d.step_times):
            from_stage, to_stage = d.path[s], d.path[s + 1]
            add_activity(
                type="stage_change",
                description=stage_change_text(from_stage, to_stage),
                contact_id=d.contact,
                deal_id=deal_id,
                occurred_at=moment,
                from_stage=from_stage,
                to_stage=to_stage,
            )

    open_deal_ids = [i + 1 for i, d in enumerate(seed_deals) if d.stage not in ("won", "lost")]
    deal_contact = {row["id"]: row["contact_id"] for row in deals}

    # Open follow-ups, mostly on open deals.
    for n, days in enumerate(OPEN_FOLLOW_UP_DAYS):
        kind, text = FOLLOW_UP_TEXTS[n]
        deal_id = open_deal_ids[(n * 5) % len(open_deal_ids)]
        due = today + timedelta(days=days)
        logged = min(due, today) - timedelta(days=rng.randint(2, 9))
        add_activity(
            type=kind,
            description=text,
            contact_id=deal_contact[deal_id],
            deal_id=deal_id,
            occurred_at=_at(logged, rng, now),
            follow_up_date=due,
        )

    # The rest: notes, calls and emails over the past 12 months, some with follow-ups now done.
    texts = {"note": NOTES, "call": CALLS, "email": EMAILS}
    done_left = DONE_FOLLOW_UPS
    while len(activities) < OTHER_ACTIVITIES:
        kind = ("note", "call", "email")[len(activities) % 3]
        day = today - timedelta(days=rng.randint(0, 360))
        if rng.random() < 0.7:
            deal_id = rng.randint(1, len(deals))
            contact_id = deal_contact[deal_id]
        else:
            deal_id = None
            contact_id = rng.randint(1, len(contacts))
        follow_up = None
        done = False
        if done_left and day < today - timedelta(days=14):
            follow_up = day + timedelta(days=rng.randint(3, 10))
            done = True
            done_left -= 1
        add_activity(
            type=kind,
            description=rng.choice(texts[kind]),
            contact_id=contact_id,
            deal_id=deal_id,
            occurred_at=_at(day, rng, now),
            follow_up_date=follow_up,
            follow_up_done=done,
        )

    for i, a in enumerate(sorted(activities, key=lambda a: a["occurred_at"])):
        a["id"] = i + 1
    activities.sort(key=lambda a: a["id"])
    return {"organizations": orgs, "contacts": contacts, "deals": deals, "activities": activities}


def load(conn: Connection) -> dict[str, int]:
    from accountable.crm.tables import activities, contacts, deals, organizations

    data = build(clock.today(), clock.now())
    for table in (organizations, contacts, deals, activities):
        conn.execute(insert(table), data[table.name])
    return {name: len(rows) for name, rows in data.items()}


def ensure_database() -> None:
    """Creates the tables and loads the sample data, but only into a new database.

    Both happen in one transaction, so a failed first start leaves no empty schema behind.
    """
    with db.write() as conn:
        if not db.has_schema(conn):
            db.create_schema(conn)
            load(conn)


def reset() -> dict[str, int]:
    """Drops, recreates and reloads every table in one transaction. Safe while the app runs."""
    db.load_tables()
    with db.write() as conn:
        db.metadata.drop_all(conn)
        db.metadata.create_all(conn)
        return load(conn)


def main(argv: list[str]) -> None:
    if "--reset" in argv:
        counts = reset()
        summary = ", ".join(f"{n} {name}" for name, n in counts.items())
        print(f"Reset {db.db_path()} to the sample data: {summary}.")
    else:
        ensure_database()
        print(f"Database ready at {db.db_path()}")


if __name__ == "__main__":
    main(sys.argv[1:])
