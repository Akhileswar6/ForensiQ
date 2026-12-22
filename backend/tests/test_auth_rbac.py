from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.auth import router as auth_router
from app.api.cases import router as cases_router
from app.core.security import hash_password
from app.database.base import Base
from app.database.session import get_db
from app.models.audit import AuditLog
from app.models.user import User


def _build_test_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    Base.metadata.create_all(bind=engine)

    app = FastAPI()
    app.include_router(auth_router)
    app.include_router(cases_router)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app), TestingSessionLocal


def test_auth_register_login_and_me():
    client, _ = _build_test_client()

    unauth = client.get("/auth/me")
    assert unauth.status_code == 401

    reg = client.post(
        "/auth/register",
        json={
            "name": "Alice Investigator",
            "email": "Alice@ForensiQ.Local",
            "password": "StrongPassword123",
        },
    )
    assert reg.status_code == 201
    body = reg.json()
    assert body["user"]["email"] == "alice@forensiq.local"
    assert body["user"]["role"] == "investigator"
    token = body["access_token"]

    dup = client.post(
        "/auth/register",
        json={
            "name": "Alice Two",
            "email": "alice@forensiq.local",
            "password": "StrongPassword123",
        },
    )
    assert dup.status_code == 409

    bad_login = client.post(
        "/auth/login",
        json={"email": "alice@forensiq.local", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/auth/login",
        json={"email": "alice@forensiq.local", "password": "StrongPassword123"},
    )
    assert good_login.status_code == 200

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alice@forensiq.local"


def test_profile_update_password_and_activity():
    client, _ = _build_test_client()

    reg = client.post(
        "/auth/register",
        json={
            "name": "Ravi Investigator",
            "email": "ravi@forensiq.local",
            "password": "OldPassword123",
        },
    ).json()
    headers = {"Authorization": f"Bearer {reg['access_token']}"}

    upd = client.patch("/auth/me", json={"name": "Ravi Kumar"}, headers=headers)
    assert upd.status_code == 200
    assert upd.json()["name"] == "Ravi Kumar"

    bad_pw = client.patch(
        "/auth/me",
        json={"current_password": "WrongPassword", "new_password": "NewPassword123!"},
        headers=headers,
    )
    assert bad_pw.status_code == 400

    ok_pw = client.patch(
        "/auth/me",
        json={"current_password": "OldPassword123", "new_password": "NewPassword123!"},
        headers=headers,
    )
    assert ok_pw.status_code == 200

    new_login = client.post(
        "/auth/login",
        json={"email": "ravi@forensiq.local", "password": "NewPassword123!"},
    )
    assert new_login.status_code == 200

    act = client.get("/auth/me/activity", headers=headers)
    assert act.status_code == 200
    act_body = act.json()
    assert act_body["total_actions"] >= 3
    assert any(item["action"] == "Profile updated" for item in act_body["items"])


def test_cases_crud_rbac_and_idor_block():
    client, SessionLocal = _build_test_client()

    with SessionLocal() as db:
        admin = User(
            name="Admin User",
            email="admin@forensiq.local",
            password_hash=hash_password("AdminPass123"),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()

    inv1 = client.post(
        "/auth/register",
        json={"name": "Inv One", "email": "inv1@forensiq.local", "password": "Password123"},
    ).json()
    inv2 = client.post(
        "/auth/register",
        json={"name": "Inv Two", "email": "inv2@forensiq.local", "password": "Password123"},
    ).json()
    admin_login = client.post(
        "/auth/login",
        json={"email": "admin@forensiq.local", "password": "AdminPass123"},
    ).json()

    h1 = {"Authorization": f"Bearer {inv1['access_token']}"}
    h2 = {"Authorization": f"Bearer {inv2['access_token']}"}
    ha = {"Authorization": f"Bearer {admin_login['access_token']}"}

    assert client.get("/cases").status_code == 401

    created = client.post(
        "/cases",
        json={"title": "Midnight SSH Breach", "description": "Payroll exfil", "priority": "high"},
        headers=h1,
    )
    assert created.status_code == 201
    case_id = created.json()["id"]
    assert created.json()["case_number"].endswith("-0001")

    assert client.get(f"/cases/{case_id}", headers=h2).status_code == 403
    assert client.patch(f"/cases/{case_id}", json={"status": "closed"}, headers=h2).status_code == 403
    assert client.get("/cases", headers=h2).json()["total"] == 0

    assign = client.post(
        f"/cases/{case_id}/members",
        json={"user_id": inv2["user"]["id"], "permission": "viewer"},
        headers=h1,
    )
    assert assign.status_code == 201

    assert client.get(f"/cases/{case_id}", headers=h2).status_code == 200
    assert client.patch(f"/cases/{case_id}", json={"status": "closed"}, headers=h2).status_code == 403

    assert client.get(f"/cases/{case_id}", headers=ha).status_code == 200
    assert client.get("/cases", headers=ha).json()["total"] == 1

    patched = client.patch(f"/cases/{case_id}", json={"status": "in_progress"}, headers=h1)
    assert patched.status_code == 200
    assert patched.json()["status"] == "in_progress"

    with SessionLocal() as db:
        actions = [row.action for row in db.query(AuditLog).all()]
        assert "Case created" in actions
        assert "Case updated" in actions
        assert "Case member assigned" in actions
