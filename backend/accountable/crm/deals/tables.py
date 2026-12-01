from sqlalchemy import CheckConstraint, Column, Date, DateTime, ForeignKey, Index, Integer, String, Table

from accountable.db import metadata

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("former_organization_name", String(200)),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False, server_default="new"),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')", name="ck_deals_stage"
    ),
    CheckConstraint("value_cents >= 0", name="ck_deals_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
)
