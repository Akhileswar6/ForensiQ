from collections.abc import Callable
from datetime import datetime, timezone
from uuid import UUID

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import PERMISSION_RANK, get_current_user, require_case_access
from app.database.session import SessionLocal, get_db
from app.models.case import Case, CaseMember
from app.models.event import Event
from app.models.evidence import Evidence
from app.models.user import User
from app.schemas.evidence import EvidenceListOut, EvidenceOut, EvidenceVerifyOut
from app.services.audit.logger import log_audit
from app.services.evidence.ingest import save_original_with_hash, validate_upload_metadata
from app.services.evidence.verify import verify_evidence_hash
from app.services.parsing import process_evidence_job

router = APIRouter(tags=["Evidence"])


def get_session_factory() -> Callable[[], Session]:
    return SessionLocal


def _check_evidence_case_access(
    db: Session,
    user: User,
    evidence: Evidence | None,
    min_permission: str = "viewer",
) -> Evidence:
    if evidence is None:
        if user.role == "admin":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Evidence item not found",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient case permission",
        )

    if user.role != "admin":
        membership = (
            db.query(CaseMember)
            .filter(
                CaseMember.case_id == evidence.case_id,
                CaseMember.user_id == user.id,
            )
            .first()
        )
        if membership is None or PERMISSION_RANK.get(membership.permission, 0) < PERMISSION_RANK[min_permission]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient case permission",
            )
    return evidence


def _build_evidence_out(db: Session, item: Evidence) -> EvidenceOut:
    event_count = db.query(func.count(Event.id)).filter(Event.evidence_id == item.id).scalar() or 0
    rows = (
        db.query(Event.parse_warnings)
        .filter(Event.evidence_id == item.id)
        .all()
    )
    warning_count = sum(1 for (warnings,) in rows if warnings)
    base = EvidenceOut.model_validate(item)
    base.event_count = int(event_count)
    base.warning_count = int(warning_count)
    return base


@router.post(
    "/cases/{case_id}/evidence",
    response_model=EvidenceOut,
    status_code=status.HTTP_202_ACCEPTED,
)
async def upload_evidence(
    case_id: UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(require_case_access("editor")),
    db: Session = Depends(get_db),
    session_factory: Callable[[], Session] = Depends(get_session_factory),
) -> EvidenceOut:
    case = db.query(Case).filter(Case.id == case_id).first()
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found",
        )

    safe_name, _, mime_type = validate_upload_metadata(file.filename, file.content_type)
    storage_key, sha256_hex, size_bytes = await save_original_with_hash(
        file,
        settings.originals_dir,
        settings.MAX_UPLOAD_BYTES,
    )

    evidence = Evidence(
        case_id=case_id,
        original_name=safe_name,
        storage_key=storage_key,
        mime_type=mime_type,
        size_bytes=size_bytes,
        sha256=sha256_hex,
        status="Pending",
        uploaded_by=current_user.id,
    )
    db.add(evidence)
    db.flush()

    log_audit(
        db,
        action="Evidence received",
        object_type="evidence",
        user_id=current_user.id,
        case_id=case_id,
        object_id=evidence.id,
        details={"original_name": safe_name, "size_bytes": size_bytes},
    )
    log_audit(
        db,
        action="Integrity calculated",
        object_type="evidence",
        user_id=current_user.id,
        case_id=case_id,
        object_id=evidence.id,
        details={"algorithm": "SHA-256", "sha256": sha256_hex},
    )
    db.commit()
    db.refresh(evidence)

    background_tasks.add_task(
        process_evidence_job,
        evidence.id,
        session_factory,
        settings.storage_path,
    )

    return _build_evidence_out(db, evidence)


@router.get("/cases/{case_id}/evidence", response_model=EvidenceListOut)
def list_case_evidence(
    case_id: UUID,
    current_user: User = Depends(require_case_access("viewer")),
    db: Session = Depends(get_db),
) -> EvidenceListOut:
    items = (
        db.query(Evidence)
        .filter(Evidence.case_id == case_id)
        .order_by(Evidence.uploaded_at.desc())
        .all()
    )
    return EvidenceListOut(
        items=[_build_evidence_out(db, item) for item in items],
        total=len(items),
    )


@router.get("/evidence/{evidence_id}", response_model=EvidenceOut)
def get_evidence(
    evidence_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceOut:
    item = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    evidence = _check_evidence_case_access(db, current_user, item, "viewer")

    log_audit(
        db,
        action="Evidence accessed",
        object_type="evidence",
        user_id=current_user.id,
        case_id=evidence.case_id,
        object_id=evidence.id,
    )
    db.commit()
    return _build_evidence_out(db, evidence)


@router.post("/evidence/{evidence_id}/verify", response_model=EvidenceVerifyOut)
def verify_evidence(
    evidence_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceVerifyOut:
    item = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    evidence = _check_evidence_case_access(db, current_user, item, "viewer")

    matched, current_sha256 = verify_evidence_hash(evidence, settings.originals_dir)
    verified_at = datetime.now(timezone.utc)

    log_audit(
        db,
        action="Integrity verified" if matched else "Integrity mismatch",
        object_type="evidence",
        user_id=current_user.id,
        case_id=evidence.case_id,
        object_id=evidence.id,
        details={
            "matched": matched,
            "stored_sha256": evidence.sha256,
            "current_sha256": current_sha256,
        },
    )
    db.commit()

    return EvidenceVerifyOut(
        evidence_id=evidence.id,
        matched=matched,
        stored_sha256=evidence.sha256,
        current_sha256=current_sha256,
        verified_at=verified_at,
    )
