from typing import Any

from sqlalchemy import JSON, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared declarative base for all ORM models."""


# Portable TEXT[] on PostgreSQL (Supabase) with JSON fallback for SQLite unit tests.
StringListType: Any = JSON().with_variant(ARRAY(Text()), "postgresql")
