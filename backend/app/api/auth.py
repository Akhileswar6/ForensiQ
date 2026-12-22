from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserActivityItem,
    UserActivityOut,
    UserOut,
)
from app.services.audit.logger import log_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="investigator",
        is_active=True,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        action="User registered",
        object_type="user",
        user_id=user.id,
        object_id=user.id,
        details={"email": user.email, "role": user.role},
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    log_audit(
        db,
        action="User logged in",
        object_type="user",
        user_id=user.id,
        object_id=user.id,
        details={"email": user.email},
    )
    db.commit()

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated_fields: list[str] = []

    if payload.name is not None and payload.name != current_user.name:
        current_user.name = payload.name
        updated_fields.append("name")

    if payload.new_password is not None:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        current_user.password_hash = hash_password(payload.new_password)
        updated_fields.append("password")

    if updated_fields:
        log_audit(
            db,
            action="Profile updated",
            object_type="user",
            user_id=current_user.id,
            object_id=current_user.id,
            details={"updated_fields": updated_fields},
        )
        db.commit()
        db.refresh(current_user)

    return UserOut.model_validate(current_user)


@router.get("/me/activity", response_model=UserActivityOut)
def get_my_activity(
    limit: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserActivityOut:
    base_query = db.query(AuditLog).filter(AuditLog.user_id == current_user.id)
    total_actions = base_query.count()
    rows = (
        base_query.order_by(AuditLog.timestamp.desc())
        .limit(limit)
        .all()
    )
    return UserActivityOut(
        items=[UserActivityItem.model_validate(row) for row in rows],
        total_actions=total_actions,
    )
