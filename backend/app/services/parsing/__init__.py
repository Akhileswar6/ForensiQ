import shutil
from pathlib import Path
from uuid import UUID, uuid4

from app.core.config import settings
from app.database.session import SessionLocal
from app.models.event import Event
from app.models.evidence import Evidence
from app.services.audit.logger import log_audit
from app.services.parsing.base import BaseParser
from app.services.parsing.csv_parser import CsvParser
from app.services.parsing.json_parser import JsonParser
from app.services.parsing.log_parser import LogTextParser
from app.services.parsing.normalizer import normalize_record


def get_parser_for_filename(filename: str) -> BaseParser:
    ext = Path(filename).suffix.lower()
    if ext == ".csv":
        return CsvParser()
    if ext in (".json", ".ndjson"):
        return JsonParser()
    if ext in (".txt", ".log"):
        return LogTextParser()
    raise ValueError(f"Unsupported evidence extension: {ext}")


def process_evidence_job(
    evidence_id: UUID,
    db_factory=SessionLocal,
    storage_root: Path | None = None,
) -> None:
    root = (storage_root or settings.storage_path).resolve()
    originals_dir = (root / "originals").resolve()
    working_dir = (root / "working").resolve()
    working_dir.mkdir(parents=True, exist_ok=True)
    working_copy = working_dir / f"{uuid4()}"

    db = db_factory()
    try:
        evidence = db.query(Evidence).filter(Evidence.id == evidence_id).first()
        if evidence is None:
            return

        parser = get_parser_for_filename(evidence.original_name)
        evidence.status = "Processing"
        evidence.parser_version = parser.parser_version
        log_audit(
            db,
            action="Processing started",
            object_type="evidence",
            user_id=evidence.uploaded_by,
            case_id=evidence.case_id,
            object_id=evidence.id,
            details={"parser_version": parser.parser_version},
        )
        db.commit()

        original_path = (originals_dir / evidence.storage_key).resolve()
        if original_path.parent != originals_dir or not original_path.is_file():
            raise FileNotFoundError("Original evidence file missing from storage")

        shutil.copyfile(original_path, working_copy)
        parsed_records = parser.parse(working_copy)

        warning_count = 0
        event_rows: list[Event] = []
        for record in parsed_records:
            normalized = normalize_record(record)
            if normalized["parse_warnings"]:
                warning_count += 1
            event_rows.append(
                Event(
                    case_id=evidence.case_id,
                    evidence_id=evidence.id,
                    **normalized,
                )
            )

        if event_rows:
            db.add_all(event_rows)

        evidence.status = "Completed"
        evidence.error_message = None
        log_audit(
            db,
            action="Processing completed",
            object_type="evidence",
            user_id=evidence.uploaded_by,
            case_id=evidence.case_id,
            object_id=evidence.id,
            details={
                "parser_version": parser.parser_version,
                "record_count": len(event_rows),
                "warning_count": warning_count,
            },
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        evidence = db.query(Evidence).filter(Evidence.id == evidence_id).first()
        if evidence is not None:
            evidence.status = "Failed"
            evidence.error_message = str(exc)[:1000]
            log_audit(
                db,
                action="Processing failed",
                object_type="evidence",
                user_id=evidence.uploaded_by,
                case_id=evidence.case_id,
                object_id=evidence.id,
                details={"error": str(exc)[:500]},
            )
            db.commit()
    finally:
        working_copy.unlink(missing_ok=True)
        db.close()
