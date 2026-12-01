"""Every CRM table, imported in dependency order so `metadata` knows them all."""

from accountable.crm.organizations.tables import organizations
from accountable.crm.contacts.tables import contacts
from accountable.crm.deals.tables import deals
from accountable.crm.activities.tables import activities

__all__ = ["organizations", "contacts", "deals", "activities"]
