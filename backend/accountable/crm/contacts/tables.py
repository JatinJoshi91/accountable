from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Table

from accountable.db import metadata

STATUSES = ("lead", "qualified", "customer")

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", String(200), nullable=False),
    Column("last_name", String(200)),
    Column("email", String(320)),
    Column("phone", String(100)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_status", "status"),
)
