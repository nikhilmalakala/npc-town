"""NPC Metadata schema (Section J)."""

from pydantic import Field

from app.schemas.common import StrictBaseModel, utc_now
from datetime import datetime


class NPCMetadata(StrictBaseModel):
    """System lifecycle and audit metadata for an NPC record."""

    created_at: datetime = Field(default_factory=utc_now)
    last_updated: datetime = Field(default_factory=utc_now)
    is_active: bool = True

