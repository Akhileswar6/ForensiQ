from uuid import UUID

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.auth import router as auth_router
from app.api.cases import router as cases_router
from app.api.evidence import get_session_factory, router as evidence_router
from app.core.config import settings
from app.database.base import Base
from app.database.session import get_db
from app.models.event import Event
from app.models.evidence import Evidence


def _build_evidence_client(tmp_path):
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
    app.include_router(evidence_router)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_session_factory] = lambda: TestingSessionLocal

    original_storage = settings.STORAGE_ROOT
    settings.STORAGE_ROOT = str(tmp_path)
    return TestClient(app), TestingSessionLocal, original_storage


def test_evidence_upload_parse_and_tamper_verify(tmp_path):
    client, SessionLocal, original_storage = _build_evidence_client(tmp_path)
    try:
        owner = client.post(
            "/auth/register",
            json={"name": "Owner", "email": "owner@forensiq.local", "password": "Password123"},
        ).json()
        outsider = client.post(
            "/auth/register",
            json={"name": "Outsider", "email": "outsider@forensiq.local", "password": "Password123"},
        ).json()
        h_owner = {"Authorization": f"Bearer {owner['access_token']}"}
        h_out = {"Authorization": f"Bearer {outsider['access_token']}"}

        case_res = client.post(
            "/cases",
            json={"title": "SOC Exfil", "priority": "high"},
            headers=h_owner,
        )
        case_id = case_res.json()["id"]

        bad_ext = client.post(
            f"/cases/{case_id}/evidence",
            files={"file": ("malware.exe", b"MZbinary", "application/octet-stream")},
            headers=h_owner,
        )
        assert bad_ext.status_code == 400

        bad_bin = client.post(
            f"/cases/{case_id}/evidence",
            files={"file": ("spoofed.csv", b"col1,col2\x00\x01", "text/csv")},
            headers=h_owner,
        )
        assert bad_bin.status_code == 400

        csv_bytes = (
            b"timestamp,user,src_ip,action,description\n"
            b"2026-11-18T02:14:00Z,admin,185.220.101.4,login_failed,Failed SSH login\n"
            b"2026-11-18 07:49:00 +0530,admin,185.220.101.4,login,Accepted SSH login\n"
        )
        up_csv = client.post(
            f"/cases/{case_id}/evidence",
            files={"file": ("auth_events.csv", csv_bytes, "text/csv")},
            headers=h_owner,
        )
        assert up_csv.status_code == 202
        ev_csv = up_csv.json()
        assert ev_csv["original_name"] == "auth_events.csv"
        assert len(ev_csv["sha256"]) == 64

        json_bytes = (
            b'{"events":[{"timestamp":"2026-11-18T07:49:00+05:30","action":"file_access",'
            b'"description":"Exported payroll_archive.zip on FIN-SRV-01"}]}'
        )
        up_json = client.post(
            f"/cases/{case_id}/evidence",
            files={"file": ("file_activity.json", json_bytes, "application/json")},
            headers=h_owner,
        )
        assert up_json.status_code == 202

        log_bytes = (
            b"2026-11-18T02:21:00Z ALERT outbound transfer FIN-SRV-01 -> 185.220.101.4\n"
            b"CORRUPT_LOG_ENTRY_NO_TIMESTAMP\n"
        )
        up_log = client.post(
            f"/cases/{case_id}/evidence",
            files={"file": ("system_alerts.log", log_bytes, "text/plain")},
            headers=h_owner,
        )
        assert up_log.status_code == 202
        ev_log_id = up_log.json()["id"]

        inv = client.get(f"/cases/{case_id}/evidence", headers=h_owner)
        assert inv.status_code == 200
        items = inv.json()["items"]
        assert inv.json()["total"] == 3
        assert all(item["status"] == "Completed" for item in items)

        assert client.get(f"/evidence/{ev_csv['id']}", headers=h_out).status_code == 403
        assert client.post(f"/evidence/{ev_csv['id']}/verify", headers=h_out).status_code == 403

        with SessionLocal() as db:
            events = db.query(Event).filter(Event.case_id == UUID(case_id)).all()
            assert len(events) == 5
            malformed = [e for e in events if e.event_type == "malformed"]
            assert len(malformed) == 1
            assert malformed[0].source_record_ref == "line:2"
            assert not list((tmp_path / "working").glob("*"))

            ev_row = db.query(Evidence).filter(Evidence.id == UUID(ev_log_id)).first()
            storage_key = ev_row.storage_key

        verify_ok = client.post(f"/evidence/{ev_log_id}/verify", headers=h_owner)
        assert verify_ok.status_code == 200
        assert verify_ok.json()["matched"] is True

        tampered = tmp_path / "originals" / storage_key
        tampered.write_bytes(tampered.read_bytes() + b"\nTAMPERED")

        verify_bad = client.post(f"/evidence/{ev_log_id}/verify", headers=h_owner)
        assert verify_bad.status_code == 200
        assert verify_bad.json()["matched"] is False
        assert verify_bad.json()["stored_sha256"] != verify_bad.json()["current_sha256"]
    finally:
        settings.STORAGE_ROOT = original_storage
