from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class EvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    case_id: UUID
    original_name: str
    mime_type: str
    size_bytes: int
    sha256: str
    status: str
    parser_version: str | None
    error_message: str | None
    uploaded_by: UUID
    uploaded_at: datetime
    event_count: int = 0
    warning_count: int = 0


class EvidenceListOut(BaseModel):
    items: list[EvidenceOut]
    total: int


class EvidenceVerifyOut(BaseModel):
    evidence_id: UUID
    matched: bool
    stored_sha256: str
    current_sha256: str
    verified_at: datetime
