import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.models.audit import AuditLog


def log_audit(
    db: Session,
    *,
    action: str,
    object_type: str,
    user_id: uuid.UUID | None = None,
    case_id: uuid.UUID | None = None,
    object_id: uuid.UUID | None = None,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        case_id=case_id,
        action=action,
        object_type=object_type,
        object_id=object_id,
        details=details or {},
    )
    db.add(entry)
    return entry
