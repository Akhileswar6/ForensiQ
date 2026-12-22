
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_case_access
from app.database.session import get_db
from app.models.case import Case, CaseMember
from app.models.user import User
from app.schemas.case import (
    CaseCreate,
    CaseDetailOut,
    CaseListOut,
    CaseMemberAdd,
    CaseMemberOut,
    CaseOut,
    CaseUpdate,
)
from app.services.audit.logger import log_audit

router = APIRouter(prefix="/cases", tags=["Cases"])


def _next_case_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"FQ-{year}-"
    existing = (
        db.query(Case.case_number)
        .filter(Case.case_number.like(f"{prefix}%"))
        .all()
    )
    max_seq = 0
    for (num,) in existing:
        tail = num.removeprefix(prefix)
        if tail.isdigit():
            max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:04d}"


@router.get("", response_model=CaseListOut)
def list_cases(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseListOut:
    query = db.query(Case)
    if current_user.role != "admin":
        query = query.join(CaseMember, CaseMember.case_id == Case.id).filter(
            CaseMember.user_id == current_user.id
        )

    if status_filter:
        query = query.filter(Case.status == status_filter)
    if priority:
        query = query.filter(Case.priority == priority)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Case.title.ilike(pattern),
                Case.case_number.ilike(pattern),
                Case.description.ilike(pattern),
            )
        )

    total = query.count()
    items = (
        query.order_by(Case.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return CaseListOut(
        items=[CaseOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
def create_case(
    payload: CaseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseOut:
    case = Case(
        case_number=_next_case_number(db),
        title=payload.title,
        description=payload.description,
        status="open",
        priority=payload.priority,
        created_by=current_user.id,
    )
    db.add(case)
    db.flush()

    membership = CaseMember(
        case_id=case.id,
        user_id=current_user.id,
        permission="owner",
    )
    db.add(membership)

    log_audit(
        db,
        action="Case created",
        object_type="case",
        user_id=current_user.id,
        case_id=case.id,
        object_id=case.id,
        details={"case_number": case.case_number, "priority": case.priority},
    )
    db.commit()
    db.refresh(case)
    return CaseOut.model_validate(case)


@router.get("/{case_id}", response_model=CaseDetailOut)
def get_case(
    case_id: UUID,
    current_user: User = Depends(require_case_access("viewer")),
    db: Session = Depends(get_db),
) -> CaseDetailOut:
    case = db.query(Case).filter(Case.id == case_id).first()
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found",
        )

    rows = (
        db.query(CaseMember, User)
        .join(User, User.id == CaseMember.user_id)
        .filter(CaseMember.case_id == case_id)
        .all()
    )
    members = [
        CaseMemberOut(
            id=member.id,
            user_id=member.user_id,
            permission=member.permission,
            name=user.name,
            email=user.email,
        )
        for member, user in rows
    ]

    log_audit(
        db,
        action="Case viewed",
        object_type="case",
        user_id=current_user.id,
        case_id=case.id,
        object_id=case.id,
    )
    db.commit()

    base = CaseOut.model_validate(case)
    return CaseDetailOut(**base.model_dump(), members=members)


@router.patch("/{case_id}", response_model=CaseOut)
def update_case(
    case_id: UUID,
    payload: CaseUpdate,
    current_user: User = Depends(require_case_access("editor")),
    db: Session = Depends(get_db),
) -> CaseOut:
    case = db.query(Case).filter(Case.id == case_id).first()
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(case, field, value)

    log_audit(
        db,
        action="Case updated",
        object_type="case",
        user_id=current_user.id,
        case_id=case.id,
        object_id=case.id,
        details={"updated_fields": sorted(updates.keys())},
    )
    db.commit()
    db.refresh(case)
    return CaseOut.model_validate(case)


@router.post(
    "/{case_id}/members",
    response_model=CaseMemberOut,
    status_code=status.HTTP_201_CREATED,
)
def add_case_member(
    case_id: UUID,
    payload: CaseMemberAdd,
    current_user: User = Depends(require_case_access("owner")),
    db: Session = Depends(get_db),
) -> CaseMemberOut:
    case = db.query(Case).filter(Case.id == case_id).first()
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found",
        )

    target_user = db.query(User).filter(User.id == payload.user_id, User.is_active.is_(True)).first()
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user not found",
        )

    membership = (
        db.query(CaseMember)
        .filter(CaseMember.case_id == case_id, CaseMember.user_id == payload.user_id)
        .first()
    )
    if membership is None:
        membership = CaseMember(
            case_id=case_id,
            user_id=payload.user_id,
            permission=payload.permission,
        )
        db.add(membership)
        db.flush()
    else:
        membership.permission = payload.permission

    log_audit(
        db,
        action="Case member assigned",
        object_type="case_member",
        user_id=current_user.id,
        case_id=case_id,
        object_id=membership.id,
        details={"target_user_id": str(payload.user_id), "permission": payload.permission},
    )
    db.commit()
    db.refresh(membership)

    return CaseMemberOut(
        id=membership.id,
        user_id=membership.user_id,
        permission=membership.permission,
        name=target_user.name,
        email=target_user.email,
    )
